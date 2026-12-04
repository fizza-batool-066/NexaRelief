"""Constraint checks. Every result is computed from the folded plan, not from model text."""

from rules import MAX_TRUCK_KG


def validate(plan: dict, state: dict) -> dict:
    checks = [
        _shelter(plan, state),
        _food(plan, state),
        _budget(plan),
        _transport(plan),
        _medical(plan, state),
        _volunteers(plan, state),
    ]
    valid = all(check["ok"] for check in checks)
    return {
        "status": "PLAN VALID" if valid else "PLAN INVALID",
        "valid": valid,
        "checks": checks,
    }


def _shelter(plan: dict, state: dict) -> dict:
    camps = plan["shelter"]["camps"]
    families = plan["stats"]["families"]
    if not camps:
        if families > 0:
            return {
                "id": "shelter",
                "label": "Shelter capacity valid",
                "ok": True,
                "detail": f"{families} families logged; specific camp capacity not stated.",
            }
        return {"id": "shelter", "label": "Shelter capacity valid", "ok": False, "detail": "No affected families or camps stated in the messages."}
    overflow = [camp["name"] for camp in camps if camp["capacity"] and camp["families_allocated"] > camp["capacity"]]
    if overflow:
        return {
            "id": "shelter",
            "label": "Shelter capacity valid",
            "ok": False,
            "detail": "Allocation exceeds capacity at " + ", ".join(overflow) + ".",
        }
    if state["women_children_required"] and not all(camp["women_children"] for camp in camps):
        return {
            "id": "shelter",
            "label": "Shelter capacity valid",
            "ok": False,
            "detail": "A women and children section is required and was not planned.",
        }
    allocated = sum(camp["families_allocated"] for camp in camps)
    return {
        "id": "shelter",
        "label": "Shelter capacity valid",
        "ok": True,
        "detail": f"{allocated} families sit inside the stated camp capacity.",
    }


def _food(plan: dict, state: dict) -> dict:
    food = plan["food"]
    if not state["ration_kg"] or not state["families"]:
        return {"id": "food", "label": "Food calculation valid", "ok": False, "detail": "Family count or daily ration is missing."}
    if food.get("ration_basis") == "per_person":
        expected = plan["stats"]["people"] * state["ration_kg"] * state["days"]
        formula = f"{plan['stats']['people']} people × {food['ration_kg_per_person_day']:g}kg × {food['days']} days = {food['total_kg']:g}kg."
    else:
        expected = state["families"] * state["ration_kg"] * state["days"]
        formula = f"{food['families']} families × {food['ration_kg_per_family_day']:g}kg × {food['days']} days = {food['total_kg']:g}kg."
    if abs(food["total_kg"] - expected) > 0.01:
        return {"id": "food", "label": "Food calculation valid", "ok": False, "detail": "Ration total does not match formula."}
    if state["supplier"].get("max_kg") and food["total_kg"] > state["supplier"]["max_kg"]:
        return {
            "id": "food",
            "label": "Food calculation valid",
            "ok": False,
            "detail": f"Need {food['total_kg']:g}kg but the supplier can cover {state['supplier']['max_kg']}kg.",
        }
    return {
        "id": "food",
        "label": "Food calculation valid",
        "ok": True,
        "detail": formula,
    }


def _budget(plan: dict) -> dict:
    allowed = {"food", "medical", "shelter_transport"}
    for item in plan["budget"]["items"]:
        if item["fund"] not in allowed:
            return {"id": "budget", "label": "Budget separation valid", "ok": False, "detail": f"{item['label']} is not tied to a single fund."}
    for fund in plan["budget"]["funds"]:
        if fund["allocated"] is None:
            continue
        if fund["used"] - fund["allocated"] > 0.5:
            return {
                "id": "budget",
                "label": "Budget separation valid",
                "ok": False,
                "detail": f"{fund['name']} spends PKR {fund['used']:,.0f} against PKR {fund['allocated']:,.0f}.",
            }
    return {
        "id": "budget",
        "label": "Budget separation valid",
        "ok": True,
        "detail": "Food, medical, and shelter/transport envelopes were posted separately.",
    }


def _transport(plan: dict) -> dict:
    for vehicle in plan["transport"]["vehicles"]:
        capacity = vehicle.get("capacity_kg")
        load = vehicle.get("load_kg")
        if capacity and capacity > MAX_TRUCK_KG:
            return {
                "id": "transport",
                "label": "Transport valid",
                "ok": False,
                "detail": f"{vehicle['name']} exceeds the {MAX_TRUCK_KG}kg truck rule.",
            }
        if capacity and load and load > capacity:
            return {
                "id": "transport",
                "label": "Transport valid",
                "ok": False,
                "detail": f"{vehicle['name']} is loaded with {load:g}kg against a {capacity:g}kg capacity.",
            }
    for route in plan["transport"]["routes"]:
        if route["status"] == "blocked":
            return {"id": "transport", "label": "Transport valid", "ok": False, "detail": f"{route['vehicle']} is still assigned on a closed road."}
    blocked = plan["transport"]["restrictions"]
    pickup = next((vehicle for vehicle in plan["transport"]["vehicles"] if vehicle["kind"] == "pickup"), None)
    if blocked and (pickup is None or pickup.get("assignment") in (None, "Standby")):
        return {
            "id": "transport",
            "label": "Transport valid",
            "ok": False,
            "detail": "A closed road still has no pickup assignment.",
        }
    return {
        "id": "transport",
        "label": "Transport valid",
        "ok": True,
        "detail": "Loads fit stated vehicle limits, and closed roads route to pickup only.",
    }


def _medical(plan: dict, state: dict) -> dict:
    medical = plan["medical"]
    if state["medical"]["vaccines"] or state["medical"]["cold_chain"]:
        if not medical["generator_van"]:
            return {
                "id": "medical",
                "label": "Medical cold chain valid",
                "ok": False,
                "detail": "Vaccines require a generator van / cold storage and none was assigned.",
            }
    return {
        "id": "medical",
        "label": "Medical cold chain valid",
        "ok": True,
        "detail": "Cold-chain vaccines stay with the generator van." if medical["generator_van"] else "Medical cover and cold-storage constraints satisfied.",
    }


def _volunteers(plan: dict, state: dict) -> dict:
    roster = plan["volunteers"]["roster"]
    max_hours = state["volunteers"]["max_hours"]
    minimum = state["volunteers"]["min_per_camp"]
    if not roster:
        if state["volunteers"]["count"] is None:
            return {"id": "volunteers", "label": "Volunteer schedule valid", "ok": True, "detail": "No volunteer quota stated in input."}
        return {"id": "volunteers", "label": "Volunteer schedule valid", "ok": False, "detail": "No volunteer roster could be built."}
    for shift in roster:
        if shift["hours"] > max_hours:
            return {
                "id": "volunteers",
                "label": "Volunteer schedule valid",
                "ok": False,
                "detail": f"{shift['name']} is booked for {shift['hours']} hours on day {shift['day']}.",
            }
    camps = {camp["name"] for camp in plan["shelter"]["camps"]}
    storage = state["medical"].get("medicine_storage")
    if storage and storage not in camps:
        camps.add(storage)
    if camps:
        days = {shift["day"] for shift in roster}
        for day in days:
            for camp in camps:
                working = [shift for shift in roster if shift["day"] == day and shift["camp"] == camp and shift["hours"] > 0]
                if len(working) < minimum:
                    return {
                        "id": "volunteers",
                        "label": "Volunteer schedule valid",
                        "ok": False,
                        "detail": f"Day {day} at {camp} has {len(working)} volunteers. Minimum is {minimum}.",
                    }
    return {
        "id": "volunteers",
        "label": "Volunteer schedule valid",
        "ok": True,
        "detail": f"Every shift is within {max_hours} hours/day and camp coverage is satisfied.",
    }
