"""PDF reports for the relief plan and the budget envelopes."""

from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


INK = colors.HexColor("#0F172A")
BLUE = colors.HexColor("#1D4ED8")
SLATE = colors.HexColor("#334155")
LINE = colors.HexColor("#E2E8F0")
OK = colors.HexColor("#166534")
DANGER = colors.HexColor("#991B1B")


def build_plan_pdf(plan: dict) -> bytes:
    story = _header(plan, "Relief operation plan")
    stats = plan.get("stats") or {}
    story.append(_para(
        f"{stats.get('families', 0)} families · {stats.get('people', 0)} people · "
        f"{_num(stats.get('food_kg'))} kg food · {(plan.get('validation') or {}).get('status', '')}"
    ))
    story.append(Spacer(1, 4 * mm))
    story.extend(_section("Shelter", _shelter_rows(plan)))
    story.extend(_section("Food", _food_rows(plan)))
    story.extend(_section("Transport", _transport_rows(plan)))
    story.extend(_section("Medical", _medical_rows(plan)))
    story.extend(_section("Budget", _budget_rows(plan)))
    story.extend(_section("Volunteers", _volunteer_rows(plan)))
    story.extend(_section("Why these decisions", _decision_rows(plan)))
    story.extend(_section("Validation", _validation_rows(plan)))
    story.extend(_section("Rejected messages", _rejected_rows(plan)))
    return _render(story)


def build_budget_pdf(plan: dict) -> bytes:
    story = _header(plan, "Budget report")
    story.append(_para("Food, medical, and shelter/transport funds are posted separately and are never mixed."))
    story.append(Spacer(1, 4 * mm))
    budget = plan.get("budget") or {}
    fund_table = [["Fund", "Allocated", "Used", "Remaining", "Status"]]
    for fund in budget.get("funds") or []:
        fund_table.append([
            fund["name"],
            _pkr(fund.get("allocated")),
            _pkr(fund.get("used")),
            _pkr(fund.get("remaining")),
            fund.get("status", ""),
        ])
    story.append(_table(fund_table))
    story.append(Spacer(1, 6 * mm))
    items = [["Item", "Fund", "Amount", "Source"]]
    for item in budget.get("items") or []:
        items.append([item["label"], item["fund"].replace("_", " "), _pkr(item["amount"]), item.get("source", "")])
    story.extend(_section("Line items", items))
    return _render(story)


def _render(story: list) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=18 * mm,
        title="NexaRelief",
    )
    doc.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buffer.getvalue()


def _footer(canvas, doc) -> None:
    canvas.saveState()
    canvas.setFillColor(SLATE)
    canvas.setFont("Times-Roman", 9)
    canvas.drawString(16 * mm, 10 * mm, "Built by Team Eureka")
    canvas.drawRightString(A4[0] - 16 * mm, 10 * mm, f"NexaRelief  ·  {doc.page}")
    canvas.restoreState()


def _header(plan: dict, title: str) -> list:
    meta = plan.get("meta") or {}
    styles = _styles()
    return [
        Paragraph("NexaRelief", styles["brand"]),
        Paragraph(title, styles["title"]),
        Paragraph(
            f"{meta.get('operation_name', 'Relief operation')}  ·  {meta.get('district', '')}  ·  {meta.get('days', 5)} days",
            styles["body"],
        ),
        Spacer(1, 3 * mm),
    ]


def _section(title: str, rows: list[list[str]]) -> list:
    if len(rows) <= 1:
        rows = rows + [["Nothing recorded", ""]]
    return [Paragraph(title, _styles()["section"]), Spacer(1, 2 * mm), _table(rows), Spacer(1, 5 * mm)]


def _table(rows: list[list[str]]) -> Table:
    styles = _styles()
    wrapped = [[Paragraph(str(cell), styles["cell"]) for cell in row] for row in rows]
    table = Table(wrapped, hAlign="LEFT", colWidths=None)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), INK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Times-Bold"),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.3, LINE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return table


def _shelter_rows(plan: dict) -> list[list[str]]:
    rows = [["Camp", "Capacity", "Families", "Women and children", "Status"]]
    for camp in (plan.get("shelter") or {}).get("camps") or []:
        rows.append([
            camp["name"],
            str(camp["capacity"]),
            str(camp["families_allocated"]),
            "Active" if camp["women_children"] else "Not required",
            camp["status"],
        ])
    return rows


def _food_rows(plan: dict) -> list[list[str]]:
    food = plan.get("food") or {}
    supplier = food.get("supplier") or {}
    if food.get("ration_basis") == "per_person":
        ration_label = f"{_num(food.get('ration_kg_per_person_day'))} kg per person"
    else:
        ration_label = f"{_num(food.get('ration_kg_per_family_day'))} kg per family"
    return [
        ["Item", "Value"],
        ["Families", str(food.get("families", 0))],
        ["Daily ration", ration_label],
        ["Five-day ration", f"{_num(food.get('total_kg'))} kg"],
        ["Price", f"{_num(food.get('price_per_kg'))} per kg"],
        ["Cost", _pkr(food.get("cost"))],
        ["Supplier", supplier.get("name") or "Information unavailable"],
        ["Supplier cap", f"{supplier.get('max_kg')} kg" if supplier.get("max_kg") else "Information unavailable"],
        ["Delivery", supplier.get("delivery") or "Information unavailable"],
    ]


def _transport_rows(plan: dict) -> list[list[str]]:
    rows = [["Vehicle", "Capacity", "Assignment", "Status"]]
    for vehicle in (plan.get("transport") or {}).get("vehicles") or []:
        capacity = "—" if vehicle.get("capacity_kg") is None else f"{vehicle['capacity_kg']} kg"
        rows.append([vehicle["name"], capacity, vehicle.get("assignment") or "—", vehicle.get("status") or ""])
    for restriction in (plan.get("transport") or {}).get("restrictions") or []:
        rows.append(["Restriction", restriction["place"], restriction["detail"], restriction.get("source", "")])
    return rows


def _medical_rows(plan: dict) -> list[list[str]]:
    medical = plan.get("medical") or {}
    doctor = medical.get("doctor") or {}
    return [
        ["Item", "Value"],
        ["Doctor", f"Before {doctor.get('available_until_label') or '—'} at {doctor.get('location') or '—'}"],
        ["Vaccines", "Yes" if medical.get("vaccines") else "No"],
        ["Cold chain", "Required" if medical.get("cold_chain") else "Not required"],
        ["Generator van", "Assigned" if medical.get("generator_van") else "Not assigned"],
        ["Medicine storage", medical.get("medicine_storage") or "—"],
    ]


def _budget_rows(plan: dict) -> list[list[str]]:
    rows = [["Fund", "Allocated", "Used", "Remaining", "Status"]]
    for fund in (plan.get("budget") or {}).get("funds") or []:
        rows.append([fund["name"], _pkr(fund.get("allocated")), _pkr(fund.get("used")), _pkr(fund.get("remaining")), fund.get("status", "")])
    return rows


def _volunteer_rows(plan: dict) -> list[list[str]]:
    volunteers = plan.get("volunteers") or {}
    rows = [["Day", "Volunteer", "Camp", "Shift", "Hours"]]
    for shift in (volunteers.get("roster") or [])[:40]:
        rows.append([str(shift["day"]), shift["name"], shift["camp"], f"{shift['start']}–{shift['end']}", str(shift["hours"])])
    if len(volunteers.get("roster") or []) > 40:
        rows.append(["…", "Further shifts are in the dashboard", "", "", ""])
    return rows


def _decision_rows(plan: dict) -> list[list[str]]:
    rows = [["Decision", "Reasons", "Sources"]]
    for decision in plan.get("decisions") or []:
        rows.append([decision["decision"], "; ".join(decision.get("reasons") or []), ", ".join(decision.get("sources") or [])])
    return rows


def _validation_rows(plan: dict) -> list[list[str]]:
    validation = plan.get("validation") or {}
    rows = [["Check", "Result", "Detail"]]
    for check in validation.get("checks") or []:
        rows.append([check["label"], "Pass" if check["ok"] else "Fail", check["detail"]])
    rows.append(["Final", validation.get("status", ""), ""])
    return rows


def _rejected_rows(plan: dict) -> list[list[str]]:
    rows = [["Message", "Rule", "Explanation"]]
    for item in plan.get("rejected") or []:
        rows.append([item["message"], item["rule"], item["explanation"]])
    return rows


def _para(text: str):
    return Paragraph(text, _styles()["body"])


def _styles():
    base = getSampleStyleSheet()
    return {
        "brand": ParagraphStyle("brand", parent=base["Normal"], textColor=BLUE, fontName="Times-Bold", fontSize=11, alignment=TA_LEFT),
        "title": ParagraphStyle("title", parent=base["Normal"], textColor=INK, fontName="Times-Bold", fontSize=18, leading=22, spaceAfter=2),
        "section": ParagraphStyle("section", parent=base["Normal"], textColor=INK, fontName="Times-Bold", fontSize=13, spaceBefore=2),
        "body": ParagraphStyle("body", parent=base["Normal"], textColor=SLATE, fontName="Times-Roman", fontSize=10, leading=14),
        "cell": ParagraphStyle("cell", parent=base["Normal"], textColor=INK, fontName="Times-Roman", fontSize=8.5, leading=11),
    }


def _pkr(value) -> str:
    if value is None:
        return "—"
    return f"PKR {float(value):,.0f}"


def _num(value) -> str:
    if value is None:
        return "—"
    number = float(value)
    if number.is_integer():
        return str(int(number))
    return f"{number:g}"
