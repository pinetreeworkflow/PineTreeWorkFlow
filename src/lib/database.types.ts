// Types for the tables in supabase/migrations, in the shape supabase-js expects.
// Once the project is set up you can regenerate this file with:
//   npx supabase gen types typescript --project-id <your-project-ref> > src/lib/database.types.ts

export type AppRole = 'owner' | 'admin' | 'user';
export type SuggestionStatus = 'new' | 'saved' | 'done' | 'dismissed';
export type LocationSource = 'photo' | 'device' | 'manual';

/** Insert shape: the listed columns are required, the rest optional. */
type Ins<Row, Req extends keyof Row> = Pick<Row, Req> & Partial<Omit<Row, Req>>;
type Table<Row, Insert, Update = Partial<Row>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  active: boolean;
  avatar_path: string | null;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  deactivated_at: string | null;
};

export type Invitation = {
  id: string;
  email: string;
  full_name: string;
  role: AppRole;
  invited_by: string | null;
  created_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
};

export type WorkType = { name: string; sort_order: number; active: boolean };

export type Project = {
  id: string;
  name: string;
  archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Report = {
  id: string;
  project_id: string;
  user_id: string;
  report_date: string; // YYYY-MM-DD
  work_types: string[];
  tasks: string;
  notes: string;
  client_created_at: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
};

export type Note = { id: string; report_id: string; user_id: string; body: string; created_at: string };

export type NearMiss = {
  id: string;
  project_id: string;
  user_id: string;
  occurred_on: string;
  title: string;
  details: string;
  client_created_at: string | null;
  created_at: string;
  updated_at: string;
};

export type NearMissNote = { id: string; near_miss_id: string; user_id: string; body: string; created_at: string };

export type Photo = {
  id: string;
  project_id: string;
  report_id: string | null;
  near_miss_id: string | null;
  user_id: string;
  taken_on: string;
  storage_path: string;
  filename: string;
  note: string;
  lat: number | null;
  lng: number | null;
  location_source: LocationSource | null;
  client_created_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Suggestion = {
  id: string;
  user_id: string;
  body: string;
  status: SuggestionStatus;
  previous_status: SuggestionStatus | null;
  status_changed_by: string | null;
  status_changed_at: string | null;
  completion_note: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, never, Pick<Profile, 'avatar_path'>>;
      invitations: Table<Invitation, Ins<Invitation, 'email' | 'full_name'>, Partial<Pick<Invitation, 'email' | 'full_name' | 'role'>>>;
      work_types: Table<WorkType, Ins<WorkType, 'name'>>;
      projects: Table<Project, Ins<Project, 'name'>>;
      reports: Table<Report, Ins<Report, 'project_id' | 'report_date'>>;
      report_notes: Table<Note, Ins<Note, 'report_id' | 'body'>, never>;
      admin_notes: Table<Note, Ins<Note, 'report_id' | 'body'>, never>;
      near_misses: Table<NearMiss, Ins<NearMiss, 'project_id' | 'occurred_on' | 'title'>>;
      near_miss_notes: Table<NearMissNote, Ins<NearMissNote, 'near_miss_id' | 'body'>, never>;
      photos: Table<Photo, Ins<Photo, 'project_id' | 'taken_on' | 'storage_path' | 'filename'>>;
      suggestions: Table<Suggestion, Ins<Suggestion, 'body'>, Partial<Pick<Suggestion, 'status' | 'completion_note'>>>;
    };
    Views: { [_ in never]: never };
    Functions: {
      update_member_name: { Args: { target: string; new_name: string }; Returns: undefined };
      set_member_role: { Args: { target: string; new_role: AppRole }; Returns: undefined };
      set_member_active: { Args: { target: string; make_active: boolean }; Returns: undefined };
      delete_my_account: { Args: Record<string, never>; Returns: undefined };
    };
    Enums: { app_role: AppRole; suggestion_status: SuggestionStatus; location_source: LocationSource };
    CompositeTypes: { [_ in never]: never };
  };
};
