P="psql -h /tmp/pg -p 5544 -U postgres -d t -q -t -A"
O=00000000-0000-0000-0000-00000000000a; A=00000000-0000-0000-0000-00000000000b; U1=00000000-0000-0000-0000-00000000000c; U2=00000000-0000-0000-0000-00000000000d; X=00000000-0000-0000-0000-00000000000e
$P -c "truncate public.docs" 
now='(extract(epoch from now())*1000)::bigint'
$P <<SQL
insert into public.docs(collection,id,data,created_by) values
('members','$O','{"role":"owner","label":"Olive Owner","active":true}','$O'),
('members','$A','{"role":"admin","label":"Adam Admin","active":true}','$O'),
('members','$U1','{"role":"user","label":"Una User","active":true}','$O'),
('members','$U2','{"role":"user","label":"Uri User","active":true}','$O'),
('projects','p1','{"name":"Test Job"}','$O'),
('adminNotes','n1','{"text":"secret","projectId":"p1"}','$A'),
('adminNotes','n2','{"text":"public note","shared":true,"projectId":"p1","uid":"$U1"}','$U1'),
('reports','r1','{"uid":"$U1","projectId":"p1","name":"Una User"}','$U1'),
('invites','inv1','{"name":"New Guy","role":"user","email":"n@x.com"}','$A'),
('invites','inv2','{"name":"New Admin","role":"admin"}','$O'),
('suggestions','s1','{"text":"idea"}','$U1');
SQL
run(){ # user, sql
  $P -v ON_ERROR_STOP=1 -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1
}
PASS=0;FAIL=0
chk(){ name="$1"; want="$2"; got="$3"; if [ "$got" = "$want" ]; then PASS=$((PASS+1)); else FAIL=$((FAIL+1)); echo "FAIL: $name  want=[$want] got=[$got]"; fi; }
cnt(){ run "$1" "select count(*) from public.docs where $2"; }
err(){ $P -v ON_ERROR_STOP=1 -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | grep -q "ERROR" && echo denied || echo allowed; }
# reading
chk "outsider sees nothing" 0 "$(cnt $X "true")"
chk "user can't see admin note" 0 "$(cnt $U1 "id='n1'")"
chk "user sees shared note" 1 "$(cnt $U1 "id='n2'")"
chk "admin sees admin note" 1 "$(cnt $A "id='n1'")"
chk "user can't see invites" 0 "$(cnt $U1 "collection='invites'")"
chk "admin sees invites" 2 "$(cnt $A "collection='invites'")"
chk "user can't see others' suggestions" 0 "$(cnt $U2 "id='s1'")"
chk "author sees own suggestion" 1 "$(cnt $U1 "id='s1'")"
chk "owner sees suggestion" 1 "$(cnt $O "id='s1'")"
chk "user sees reports" 1 "$(cnt $U2 "id='r1'")"
# writes
chk "user can't make project" denied "$(err $U1 "insert into public.docs(collection,id,data) values ('projects','p2','{\"name\":\"x\"}')")"
chk "admin can make project" allowed "$(err $A "insert into public.docs(collection,id,data) values ('projects','p2','{\"name\":\"x\"}')")"
chk "admin can't delete project" denied "$(run $A "with d as (delete from public.docs where id='p1' returning 1) select count(*) from d" | sed 's/^1$/allowed/;s/^0$/denied/')"
chk "owner can delete project" allowed "$(run $O "with d as (delete from public.docs where id='p2' returning 1) select count(*) from d" | sed 's/^1$/allowed/;s/^0$/denied/')"
chk "user report as self" allowed "$(err $U1 "insert into public.docs(collection,id,data) values ('reports','r2','{\"uid\":\"$U1\"}')")"
chk "user report as someone else" denied "$(err $U1 "insert into public.docs(collection,id,data) values ('reports','r3','{\"uid\":\"$U2\"}')")"
chk "user edits own report" 1 "$(run $U1 "with u as (update public.docs set data=data||'{\"task\":\"x\"}' where id='r1' returning 1) select count(*) from u")"
chk "other user can't edit report" 0 "$(run $U2 "with u as (update public.docs set data=data||'{\"task\":\"y\"}' where id='r1' returning 1) select count(*) from u")"
chk "admin edits any report" 1 "$(run $A "with u as (update public.docs set data=data||'{\"task\":\"z\"}' where id='r1' returning 1) select count(*) from u")"
chk "user can't change report author" denied "$(err $U1 "update public.docs set data=data||'{\"uid\":\"$U2\"}' where id='r1'")"
chk "user can't post admin note" denied "$(err $U1 "insert into public.docs(collection,id,data) values ('adminNotes','n3','{\"text\":\"a\",\"uid\":\"$U1\"}')")"
chk "user can post shared note" allowed "$(err $U1 "insert into public.docs(collection,id,data) values ('adminNotes','n4','{\"text\":\"a\",\"shared\":true,\"uid\":\"$U1\"}')")"
chk "admin can post admin note" allowed "$(err $A "insert into public.docs(collection,id,data) values ('adminNotes','n5','{\"text\":\"a\",\"uid\":\"$A\"}')")"
chk "user can't make invite" denied "$(err $U1 "insert into public.docs(collection,id,data) values ('invites','i9','{\"role\":\"user\",\"name\":\"q\"}')")"
chk "admin can invite user" allowed "$(err $A "insert into public.docs(collection,id,data) values ('invites','i9','{\"role\":\"user\",\"name\":\"q\"}')")"
chk "admin can't invite admin" denied "$(err $A "insert into public.docs(collection,id,data) values ('invites','i10','{\"role\":\"admin\",\"name\":\"q\"}')")"
chk "owner can invite admin" allowed "$(err $O "insert into public.docs(collection,id,data) values ('invites','i10','{\"role\":\"admin\",\"name\":\"q\"}')")"
chk "user can't promote self" denied "$(err $U1 "update public.docs set data=data||'{\"role\":\"owner\"}' where id='$U1'")"
chk "admin can't promote user" denied "$(err $A "update public.docs set data=data||'{\"role\":\"admin\"}' where id='$U1'")"
chk "owner can promote user" allowed "$(err $O "update public.docs set data=data||'{\"role\":\"admin\"}' where id='$U2'")"
chk "user can't rename self" denied "$(err $U1 "update public.docs set data=data||'{\"label\":\"Boss\"}' where id='$U1'")"
chk "user can set own photo" allowed "$(err $U1 "update public.docs set data=data||'{\"photoUrl\":\"http://x\"}' where id='$U1'")"
chk "admin can edit user profile" allowed "$(err $A "update public.docs set data=data||'{\"label\":\"Una U.\"}' where id='$U1'")"
chk "admin can't delete owner" 0 "$(run $A "with d as (delete from public.docs where id='$O' returning 1) select count(*) from d")"
chk "last owner can't delete self" denied "$(err $O "delete from public.docs where id='$O'")"
chk "user can't delete member" 0 "$(run $U1 "with d as (delete from public.docs where id='$A' returning 1) select count(*) from d")"
chk "junk collection denied" denied "$(err $O "insert into public.docs(collection,id,data) values ('hax','h1','{}')")"
# claiming
chk "outsider claims bad code" false "$(run $X "select (public.claim_invite('nope')->>'ok')")"
chk "outsider claims good code" true "$(run $X "select (public.claim_invite('inv1')->>'ok')")"
chk "claimant is now a user member" user "$(run $X "select data->>'role' from public.docs where collection='members' and id='$X'")"
chk "invite is used up" 0 "$($P -c "select count(*) from public.docs where id='inv1'")"
chk "code can't be reused" false "$(run 00000000-0000-0000-0000-0000000000ff "select (public.claim_invite('inv1')->>'ok')")"
chk "first-owner refused when owner exists" false "$(run $U1 "select (public.claim_first_owner('x')->>'ok')")"
echo "pass=$PASS fail=$FAIL"
