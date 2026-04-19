# Grading Programming Lab Exams at Scale

> Moodle VPL → Python → Google Classroom, in one reproducible pipeline.

A complete walkthrough — with runnable code and anonymized demo data — for turning a Moodle VPL programming-lab-exam gradebook and plagiarism report into final grades published to Google Classroom.

## What's inside

```
tutorial/
├── README.md                      ← you are here
├── lab_grading_tutorial.ipynb     ← the full tutorial (Jupyter notebook)
├── demo_final_marks.xlsx          ← output of running the notebook end-to-end
└── demo/
    ├── demo_gradebook.xlsx        ← anonymized Moodle gradebook (15 students)
    ├── demo_plag_report.md        ← anonymized VPL similarity report
    └── make_demo_gradebook.py     ← script that built the xlsx
```

All student names are `Student A` … `Student O`. Every edge case instructors actually see in production is represented: bonus earners, full-30 non-bonus (partial third problem), absentees, students who attempted both sets, and students involved in plagiarism pairs.

## Who this is for

Course instructors and TAs running programming labs at a scale where manual grading in Google Classroom isn't practical (> ~30 students). No prior Classroom API experience needed; some Python comfort assumed.

## What you'll learn

1. Parse a Moodle gradebook export (xlsx) and compute a normalized `Lab /30` score using a best-2-of-3 rule.
2. Enforce a strict bonus rule (`10/10` iff all three problems = 100) that's distinct from the headline lab mark.
3. Parse a Moodle VPL similarity report (markdown), extract suspicious submission pairs, and cross-reference them against the gradebook.
4. Produce a multi-sheet review workbook with plag flags, bonus highlights, and color-coded absentees.
5. Convert the same calculation into Google Sheets formulas — including why `ARRAYFORMULA` is required for the `LARGE` approach.
6. Push final grades to Google Classroom via Google Apps Script — including the three gotchas (URL base64 IDs, `@ProjectPermissionDenied`, silent `null` sheet lookups) that every first-timer hits.

## How to use

### 1. Clone and install

```bash
git clone <this-repo>
cd tutorial
pip install openpyxl jupyter nbclient  # or use any Jupyter distribution
```

### 2. Run the notebook

```bash
jupyter notebook lab_grading_tutorial.ipynb
```

Run top to bottom. All outputs are already checked in so you can also read it on GitHub without executing anything.

### 3. Swap in your real data

Replace `demo/demo_gradebook.xlsx` with your own Moodle export (same sheet name: `Grades`), and `demo/demo_plag_report.md` with your VPL report saved as Markdown. The code assumes:

- Columns A–D: First name, Last name, Email, Roll No
- Columns E–G: Set 1 Q1–Q3 (scores 0–100 or `"-"` for un-attempted)
- Columns H–J: Set 2 Q1–Q3

If your column order differs, adjust the `ws.cell(row=r, column=c)` indices at the top of each section. Every other hot path keys off those columns.

### 4. Push to Classroom

See **Part 8** of the notebook. You'll create a Google Apps Script bound to the output sheet, fill in your (decoded) `COURSE_ID`, and run two functions: `pushLab2Draft` (dry-run, only you see it) then `publishLab2`.

## Why this exists

Google Classroom still has no UI import for bulk grades. The Classroom API works but is riddled with undocumented restrictions — the most painful of which is that `studentSubmissions.patch` can only write grades on assignments created by the same Google Cloud project. The notebook walks through this and a handful of related traps so you don't lose an afternoon to them.

## Contributing

If your Moodle export or VPL report has a different shape (different column order, different similarity tuple format, different section headers), contribute the adjustment as a PR. The two most common tweak points are:

- The regex in `parse_plag_pairs` (Part 4 of the notebook).
- The column indices at the top of the Apps Script (Part 8).

## License

CC-BY-4.0. Use, adapt, and share — attribution appreciated.
