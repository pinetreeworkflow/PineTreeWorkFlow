# Store listings and review

Answers and text to have ready for Google Play and the App Store. Check each against what your company actually does before submitting.

## Listing basics

- **Name**: Crew Daily Reports (or your company's name for it)
- **Short description** (Play, 80 characters): Daily reports, GPS-tagged photos and near misses for survey crews.
- **Category**: Business (both stores)
- **Privacy policy URL**: `https://<your web app address>/privacy.html` (fill in `public/privacy.html` first)
- **Audience**: adults; workplace app; no ads; not for children
- **Distribution**: the app is invite-only. For Google Play you can publish publicly (people without an invitation just can't sign up), or use a closed track or Managed Google Play for your company only. On the App Store, apps for one company's own staff can also go through **Apple Business Manager** as a custom app; public listing is fine too.

## Review sign-in (both stores require one)

1. On the Team screen, invite a reviewer email you control (e.g. `appreview@yourcompany.com`) as a **User**.
2. Create the account with that email and confirm it.
3. File one or two sample reports in a "Demo project" so the reviewer sees real content.
4. Put the email and password in the review notes (Play: App content → App access; Apple: App Review Information).

Suggested review note:

> This app is used by our land survey crews to file daily work reports. Accounts are by invitation only; use the demo account below. To try it: open "Demo project", tap + Add daily to file a report with a photo (the app asks for location to tag where photos were taken), or the yellow + Near miss button. Reports save without a connection and upload later. Account deletion: Profile (top right) → Delete my account.

## Apple: App Privacy ("nutrition label")

Data **linked to the user**, used for **App Functionality** only, **not** used for tracking:

| Apple category | What |
|---|---|
| Contact Info → Name | Name on reports |
| Contact Info → Email Address | Sign-in |
| User Content → Photos or Videos | Work photos, profile photo |
| User Content → Other User Content | Reports, notes, near misses, suggestions |
| Location → Precise Location | Where work photos were taken |
| Identifiers → User ID | Account id |

Tracking: **No**. Third-party advertising: **No**.

## Google Play: Data safety

- Data collected: **Personal info** (name, email address, user IDs), **Photos and videos** (photos), **Location** (precise location), **App activity / Other user-generated content** (reports, notes).
- Purpose: **App functionality** and **Account management**. Not shared with third parties (hosting providers that process data on your behalf don't count as sharing).
- Encrypted in transit: **Yes** (HTTPS).
- Users can request deletion: **Yes**, in the app (Profile → Delete my account) and via the contact in the privacy policy.
- Location permission declaration: foreground only, for tagging work photos.

## Things reviewers check

- **Account deletion** (Apple 5.1.1(v), Google Play policy): built in at Profile → Delete my account. It removes the sign-in, name, email and picture; work reports stay as company records under "Former team member", which the privacy policy explains. Google Play also asks for a **web link** for deletion requests: use the privacy policy's contact section, or a simple form/email address.
- **Minimum functionality** (Apple 4.2): mention offline saving, camera and GPS-tagged photos, maps, and near-miss reporting in the review notes. These go beyond a website in a wrapper.
- **Permission texts**: set in `app.config.json → permissions` and shown when the app first asks. Keep them specific.
- **Export compliance**: the iPhone project declares standard encryption only (HTTPS), so App Store Connect won't ask on each upload.

## Screenshots

Needed sizes: Apple 6.9" iPhone (1320×2868) and, if you support iPad, 13" iPad; Play phone screenshots (at least 2). Good screens to show: the project calendar with colored days, a daily report form with photos, a near miss, the photo map, the Team screen. Take them from TestFlight / an internal test build with the demo project.
