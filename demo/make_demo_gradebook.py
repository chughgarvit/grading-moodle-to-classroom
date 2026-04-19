"""Generate an anonymized demo Moodle gradebook for the tutorial.

Covers every edge case the real workflow must handle:
  - Bonus earner (all 3 = 100)
  - Full 30/30 but no bonus (partial 3rd problem)
  - Partial attempts
  - Absent (all dashes)
  - Student who attempted both sets (rare but seen in real data)
  - Two plag-flagged pairs (see make_demo_plag_report.py)
"""

import openpyxl
from pathlib import Path

HERE = Path(__file__).parent

rows = [
    # (first, last, email, roll, S1Q1, S1Q2, S1Q3, S2Q1, S2Q2, S2Q3)
    ("Student A", "-", "student.a@example.edu", "S0001", 100, 100, 100, "-", "-", "-"),
    ("Student B", "-", "student.b@example.edu", "S0002", 100, 100,  60, "-", "-", "-"),
    ("Student C", "-", "student.c@example.edu", "S0003", 100,  80,  40, "-", "-", "-"),
    ("Student D", "-", "student.d@example.edu", "S0004",  40,   0,   0, "-", "-", "-"),
    ("Student E", "-", "student.e@example.edu", "S0005", "-", "-", "-", 100, 100, 100),
    ("Student F", "-", "student.f@example.edu", "S0006", "-", "-", "-", 100,  80,  80),
    ("Student G", "-", "student.g@example.edu", "S0007", "-", "-", "-",  60,  40,  20),
    ("Student H", "-", "student.h@example.edu", "S0008", "-", "-", "-", "-", "-", "-"),  # absent
    ("Student I", "-", "student.i@example.edu", "S0009", 100, 100, 100, "-", "-", "-"),  # plag Q3
    ("Student J", "-", "student.j@example.edu", "S0010", 100, 100, 100, "-", "-", "-"),  # plag Q3 partner
    ("Student K", "-", "student.k@example.edu", "S0011", "-", "-", "-", 100,  20,  20),  # plag Q1
    ("Student L", "-", "student.l@example.edu", "S0012", "-", "-", "-", 100,  40,  40),  # plag Q1 partner
    ("Student M", "-", "student.m@example.edu", "S0013", 100,  20,  20,   0,   0,   0),  # both sets
    ("Student N", "-", "student.n@example.edu", "S0014", "-", "-", "-",  60,  60,  40),
    ("Student O", "-", "student.o@example.edu", "S0015", "-", "-", "-", "-", "-", "-"),  # absent
]

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Grades"
ws.append([
    "First name", "Last name", "Email address", "Roll or PF No",
    " [LAB-Exam-Set-1-Q1]: Problem A (Real)",
    " [LAB-Exam-Set-1-Q2]: Problem B (Real)",
    " [LAB-Exam-Set-1-Q3]: Problem C (Real)",
    " [LAB-Exam-Set-2-Q1]: Problem D (Real)",
    " [LAB-Exam-Set-2-Q2]: Problem E (Real)",
    " [LAB-Exam-Set-2-Q3]: Problem F (Real)",
])
for r in rows:
    ws.append(list(r))

out = HERE / "demo_gradebook.xlsx"
wb.save(out)
print(f"Wrote {out} with {len(rows)} students.")
