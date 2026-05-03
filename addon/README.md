# Grade Pusher — Google Workspace Add-on

> A guided wizard that pushes grades from any Google Sheet to a Google Classroom assignment. Install once; use in every Sheet.

## What it does

After install, open any Google Sheet and click the **Grade Pusher** icon in the right sidebar. The add-on walks you through four steps:

1. **Course** — paste your Classroom URL; the add-on decodes the ID.
2. **Assignment** — give it a title and max points; one click creates the assignment in Classroom.
3. **Data** — pick the tab and columns (roll, email, grade). Column names are auto-suggested.
4. **Review** — see a preview, push as **draft** (invisible to students) or **publish** (students see grades immediately).

A results card then shows `ok / missing / errors` with collapsible detail — so you can re-push any failed rows before publishing.

### Why this exists

Google Classroom has no bulk grade-upload UI. The Classroom REST API enforces a little-known "project-ownership" rule: `studentSubmissions.patch` only works on assignments created by the same Google Cloud project. The Grade Pusher add-on creates the assignment itself, so it always has write permission on the grades.

## Files

```
addon/
├── appsscript.json    # Workspace Add-on manifest
├── Code.js            # All wizard cards + Classroom calls
└── README.md          # you are here
```

Only 2 files to upload. No HTML, no CSS — CardService renders the wizard natively.

## Install — for your own use (5 minutes)

This is the fastest path. You (the script owner) can install it on your account; no OAuth verification needed.

1. **Create a new Apps Script project**
   - Go to <https://script.google.com> → **New project**.
   - Name it "Grade Pusher" (top-left).

2. **Paste the two files**
   - Rename `Code.gs` → paste contents of `Code.js`. Save.
   - Project Settings (⚙️ icon in left rail) → tick **"Show appsscript.json manifest file"**.
   - Open `appsscript.json` from the editor → paste contents of this repo's `appsscript.json`. Save.

3. **Enable the Classroom advanced service**
   - Left rail → **Services (+)** → **Google Classroom API** → **Add**.

4. **Link a Google Cloud project** (required for Workspace add-ons)
   - Project Settings → Google Cloud Platform (GCP) Project → **Change project**.
   - In a new tab go to <https://console.cloud.google.com> → **New project** (any name, e.g. `grade-pusher`).
   - In that GCP project, enable **Google Classroom API** (APIs & Services → Library).
   - Configure the **OAuth consent screen**: User type = *Internal* (for workspace orgs) or *External*; fill in app name, support email, developer email. You can leave scopes blank for now — Apps Script supplies them from the manifest.
   - Copy the **Project Number** (Project Info → Project number).
   - Back in Apps Script's Project Settings, paste the Project Number → **Set project**.

5. **Deploy as a test add-on**
   - **Deploy** button → **Test deployments** → **Install** → select "Google Sheets".
   - Confirm. The add-on is now available on your account.

6. **Use it**
   - Open any Google Sheet.
   - Right-side panel: click the **Grade Pusher** icon (the one you added).
   - Follow the wizard.

On first use you'll be prompted to authorize the Classroom + Sheets scopes. Accept.

## Install — for your department/class (unlisted Workspace distribution)

If you want colleagues to install this with one click:

1. Follow steps 1–4 above, but in step 4 use a Google Cloud project owned by your institution's Workspace (e.g. an `@iitj.ac.in` admin account).
2. OAuth consent screen → **User type: Internal** — only users in your Workspace can install; no verification required.
3. **Deploy → Manage deployments** → **Create deployment** → set version to "HEAD" initially, then publish a stable version when ready.
4. Publish the add-on to the Workspace Marketplace as **Unlisted** or **Private** (organization-only).

Internal distribution is the ideal path for course staff — anyone with your domain email can install with one click, and Google does not require the lengthy OAuth verification process.

## Install — for public distribution

If you want to publish this for any teacher worldwide:

1. Same setup as above, but OAuth consent screen → **User type: External**.
2. Submit for **OAuth verification** (App verification + CASA security assessment — takes 2–6 weeks, requires a privacy policy URL, terms of service URL).
3. Publish to Workspace Marketplace as **Public**.

This is the slowest path and generally only worth the effort if you're building a product.

## Feature checklist

- ✓ Guided 4-step wizard (no reading docs, no pasting IDs into code)
- ✓ Classroom URL auto-decoder (paste any `classroom.google.com/c/…` URL)
- ✓ Live column picker populated from the active sheet
- ✓ Auto-suggests roll/email/grade columns by header name
- ✓ Draft → Publish workflow (verify before students see grades)
- ✓ Skip-zero toggle (for bonus assignments where most students score 0)
- ✓ Resume-where-you-left-off (state persists across sidebar reopens)
- ✓ Start-over button in the universal actions menu
- ✓ "Grade another column" flow — reuse the same course for multiple assignments
- ✓ Missing/error rows shown inline with collapsible detail

## Known limits and design decisions

### The project-ownership rule is enforced as a feature

You cannot use this add-on to push grades to an assignment that was created through the Classroom UI. The add-on always creates the assignment itself (step 2). This matches Classroom's API rules — it's not a bug.

If you already created the assignment manually, either:
- Delete the manual assignment in Classroom and re-create it from the add-on, *or*
- Leave it there as a "placeholder", and create a new one from the add-on that will actually hold the grades.

### No "close submissions" action

Classroom's API doesn't expose the close-submissions toggle (that lives only in the Classroom UI). After pushing grades, close submissions manually from the three-dot menu on the assignment page in Classroom.

### Roll-number matching

Classroom stores each student's Workspace email. To match on roll number, the add-on extracts the email prefix (`b25ci1029@iitj.ac.in` → `b25ci1029`). This works out of the box for institutions where roll numbers are the email prefix — common for Indian IITs, IISc, BITS, etc.

If your roll numbers don't correspond to the email prefix, use the email column for matching instead.

## Security notes

- Requests only **`spreadsheets.currentonly`** — can read only the Sheet the user opened, not the rest of their Drive.
- Requests **`classroom.coursework.students`** and **`classroom.profile.emails`** — required for creating assignments, writing grades, and looking up student emails.
- User-supplied content (tab names, column headers, cell values) is rendered through CardService widgets (no raw HTML), so there's no XSS surface.
- All Classroom API calls happen server-side in Apps Script — no third-party server, no data leaves Google's infrastructure.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Add-on doesn't appear in sidebar | Project doesn't have a linked GCP project, or Classroom API not enabled | Recheck step 4 of install |
| "App isn't verified" on first use | You're using a personal `@gmail.com` account, not a Workspace account | Either switch to a Workspace account, or click "Advanced → Continue anyway" for testing |
| "Classroom: @ProjectPermissionDenied" when pushing | GCP project mismatch between manifest and linked project | Verify Project Number in Project Settings matches the GCP project where Classroom API is enabled |
| All grades show as `missing` | Email/roll column doesn't match Classroom's roster format | Run the add-on; try the other matching column. As a last resort, check the Classroom roster has the same emails as your sheet |
| Wizard starts over every time | Disabled cookies or `PropertiesService` quota exceeded | Quotas are ample; most likely cause is a fresh deploy clearing state. Nothing to fix — the wizard is fast enough to re-run. |

## License

CC-BY-4.0. Use, adapt, and share — attribution appreciated.
