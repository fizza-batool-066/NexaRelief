"""Turn folded facts into a 5-day relief operation. Arithmetic stays in Python."""

from datetime import datetime, timezone

from rules import MAX_TRUCK_KG, fold_atoms
from validator import validate

COORDS = {
    "government school": [30.2135, 71.4722],
    "bhu grounds": [30.1984, 71.5088],
    "bhu": [30.1984, 71.5088],
    "staging yard": [30.2210, 71.4550],
    "bridge closure": [30.2055, 71.4920],
}
MAP_CENTER = [30.209, 71.482]
MODULE_KEYS = ["shelter", "food", "transport", "medical", "budget", "volunteers"]


def build_plan(state: dict, messages: list[dict], mode: str) -> dict:
    days = int(state["days"] or 5)
    families = int(state["families"] or 0)
    per_unit = state["ration_kg"] or 0
    ration_basis = state.get("ration_basis", "per_person")
    if families > 0:
        people = families * int(state["people_per_family"] or 5)
    elif state.get("people_total"):
        people = int(state["people_total"])
    else:
        people = 0

    if ration_basis == "per_person":
        daily_kg = people * per_unit
    else:
        daily_kg = families * per_unit
    total_kg = daily_kg * days
    price = state["ration_price"]
    food_cost = round(total_kg * price) if price is not None else 0

    shelter = _shelter(state, families)
    food = _food(state, families, people, per_unit, ration_basis, daily_kg, total_kg, days, price, food_cost)
    transport = _transport(state, total_kg)
    medical = _medical(state)
    budget = _budget(state, food_cost, food["price_source"])
    volunteers = _volunteers(state, shelter["camps"], days)
    rejected = _rejected(state)
    decisions = _decisions(state, food, transport, budget, volunteers, families)
    conflicts = [state["family_conflict"]] if state["family_conflict"] else []

    used = sum(fund["used"] for fund in budget["funds"] if fund["allocated"] is not None)
    if not any(fund["allocated"] is not None for fund in budget["funds"]):
        used = sum(fund["used"] for fund in budget["funds"])
    allocated = sum(fund["allocated"] for fund in budget["funds"] if fund["allocated"] is not None)
    supplier_max = state["supplier"].get("max_kg")
    if supplier_max and total_kg > supplier_max:
        waste_risk, waste_detail = "High", f"The {total_kg:g}kg order is above the {supplier_max}kg supplier cap."
    elif supplier_max and total_kg:
        buffer = (supplier_max - total_kg) / supplier_max
        waste_risk = "Low" if buffer >= 0.1 else "Medium"
        waste_detail = f"Order matches the {days}-day requirement. Supplier can cover {supplier_max}kg."
    elif total_kg:
        waste_risk, waste_detail = "Low", f"Computed exactly for {days} days ({total_kg:g}kg)."
    else:
        waste_risk, waste_detail = "Unknown", "No ration calculation available yet."

    family_sources = len({item["source"] for item in state["family_reports"]}) or 0
    if state["family_conflict"]:
        family_confidence = 0.96
    elif family_sources >= 2:
        family_confidence = 0.98
    elif family_sources == 1:
        family_confidence = 0.9
    else:
        family_confidence = 0.4

    vehicle_count = len([vehicle for vehicle in transport["vehicles"] if vehicle["kind"] != "generator"])
    location = state.get("location") or "Mehrpur"
    plan = {
        "meta": {
            "operation_name": f"{location} Flood Relief" if families else "Relief operation",
            "district": state.get("location"),
            "days": days,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "engine": "Hybrid · Gemini AI + rule engine" if mode == "gemini" else "Rule engine",
            "mode": mode,
        },
        "extraction": {
            "location": state.get("location"),
            "families": families or None,
            "people": people or None,
            "average_family_size": state["people_per_family"] if families else None,
            "ration_price": price,
            "ration_per_person": per_unit if (per_unit and ration_basis == "per_person") else None,
            "ration_per_family": per_unit if (per_unit and ration_basis == "per_family") else None,
            "days": days,
            "road_status": state.get("road_status"),
            "vehicles": [
                {"type": v["kind"], "name": v["name"], "capacity": v.get("capacity_kg")}
                for v in transport["vehicles"]
                if v["kind"] != "generator"
            ],
            "doctor_available": medical["doctor"].get("until_label") if medical.get("doctor") else None,
            "volunteers": volunteers.get("count") or None,
            "food_required_kg": total_kg or None,
            "food_cost": food_cost or None,
        },
        "stats": {
            "families": families,
            "families_confidence": family_confidence,
            "families_sources": family_sources,
            "people": people,
            "people_note": "Stated persons per family." if not state["people_per_family_assumed"] else "5 persons per family, used because a full census was not stated.",
            "food_kg": total_kg,
            "food_confidence": 0.99 if per_unit and families else 0.4,
            "budget_used": used,
            "budget_total": allocated,
            "camps": len(shelter["camps"]),
            "vehicles": vehicle_count,
            "volunteers": state["volunteers"]["count"] or len({row["name"] for row in volunteers["roster"]}),
            "meals": families * days * 2,
            "waste_risk": waste_risk,
            "waste_detail": waste_detail,
        },
        "conflicts": conflicts,
        "decisions": decisions,
        "shelter": shelter,
        "food": food,
        "transport": transport,
        "medical": medical,
        "budget": budget,
        "volunteers": volunteers,
        "rejected": rejected,
        "messages": [
            {"id": message["id"], "source": message["source"], "channel": message["channel"], "text": message["text"]}
            for message in messages
        ],
        "facts": {
            "atoms": state["atoms"],
            "family_reports": state["family_reports"],
            "families": families,
            "ration_price": price,
            "prices": state["prices"],
        },
    }
    plan["validation"] = validate(plan, state)
    plan["replay"] = _replay(messages, state, plan)
    plan["briefing"] = _briefing(plan)
    return plan


def changed_modules(previous: dict, current: dict) -> list[str]:
    changed = []
    for key in MODULE_KEYS:
        if previous.get(key) != current.get(key):
            changed.append(key)
    return changed


def update_note(changed: list[str]) -> str:
    labels = {
        "shelter": "Shelter",
        "food": "Food",
        "transport": "Transport",
        "medical": "Medical",
        "budget": "Budget",
        "volunteers": "Volunteers",
    }
    if not changed:
        return "No planning modules changed. The new messages did not alter the operation."
    updated = ", ".join(f"{labels[key]} updated ✓" for key in changed)
    held = ", ".join(labels[key] for key in MODULE_KEYS if key not in changed)
    if not held:
        return f"{updated}."
    return f"{updated}. {held} left unchanged."


def _shelter(state: dict, families: int) -> dict:
    camps = []
    if state["camps"]:
        for camp in state["camps"]:
            camps.append(
                {
                    "name": camp["name"],
                    "capacity": camp["capacity"],
                    "families_allocated": families,
                    "occupancy": round(families / camp["capacity"], 3) if camp["capacity"] else None,
                    "women_children": bool(state["women_children_required"]),
                    "women_children_note": "Priority space is held inside this camp for women and children.",
                    "source": camp["source"],
                    "status": "VALID" if families <= camp["capacity"] else "OVER CAPACITY",
                }
            )
    return {"camps": camps}


def _food(state, families, people, per_unit, ration_basis, daily_kg, total_kg, days, price, food_cost) -> dict:
    history = [{"value": item["value"], "source": item["source"]} for item in state["prices"]]
    price_source = state["prices"][-1]["source"] if state["prices"] else None
    sources = []
    for item in state["family_reports"]:
        if item["source"] not in sources:
            sources.append(item["source"])
    if price_source and price_source not in sources:
        sources.append(price_source)
    return {
        "families": families,
        "people": people,
        "ration_basis": ration_basis,
        "ration_kg_per_person_day": per_unit if ration_basis == "per_person" else None,
        "ration_kg_per_family_day": per_unit if ration_basis == "per_family" else (per_unit * (state["people_per_family"] or 5)),
        "daily_kg": daily_kg,
        "total_kg": total_kg,
        "days": days,
        "price_per_kg": price,
        "price_source": price_source,
        "price_history": history,
        "cost": food_cost,
        "supplier": state["supplier"],
        "daily": [
            {"day": f"Day {index}", "kg": daily_kg, "cumulative": daily_kg * index}
            for index in range(1, days + 1)
        ],
        "confidence": 0.99 if families and per_unit else 0.4,
        "sources": len(sources),
    }


def _transport(state: dict, total_kg: float) -> dict:
    depot = state["depots"][0] if state["depots"] else "Staging yard"
    school = next((camp["name"] for camp in state["camps"]), "Government School")
    blocked_places = {item["place"] for item in state["access"] if not item.get("truck_access", True)}
    vehicles = []
    trucks = [vehicle for vehicle in state["vehicles"] if vehicle["kind"] == "truck"]
    pickups = [vehicle for vehicle in state["vehicles"] if vehicle["kind"] == "pickup"]
    if blocked_places and not pickups:
        pickups = [{"name": "Pickup", "kind": "pickup", "capacity_kg": None, "source": "Transport rule"}]
    remaining = total_kg
    for truck in trucks:
        capacity = truck["capacity_kg"] or 0
        if remaining > 0 and school not in blocked_places and capacity:
            load = min(remaining, capacity)
            remaining -= load
            assignment = f"Ration to {school}"
            status = "Assigned"
        else:
            load = 0
            assignment = "Standby"
            status = "Standby"
        vehicles.append({**truck, "assignment": assignment, "load_kg": load, "status": status})

    pickup_target = next(iter(blocked_places), None)
    for pickup in pickups:
        if pickup_target:
            vehicles.append(
                {
                    **pickup,
                    "assignment": f"Access run to {pickup_target}",
                    "load_kg": None,
                    "status": "Assigned",
                }
            )
        else:
            vehicles.append({**pickup, "assignment": "Standby", "load_kg": None, "status": "Standby"})

    if state["medical"]["generator_van"]:
        home = state["medical"]["medicine_storage"] or school
        vehicles.append(
            {
                "name": "Generator van",
                "kind": "generator",
                "capacity_kg": None,
                "source": "Medical Unit",
                "assignment": f"Cold chain at {home}",
                "load_kg": None,
                "status": "Assigned",
            }
        )

    routes = []
    ration_truck = next((vehicle for vehicle in vehicles if vehicle["kind"] == "truck" and vehicle["status"] == "Assigned"), None)
    if ration_truck:
        routes.append(
            {
                "from": depot,
                "to": school,
                "vehicle": ration_truck["name"],
                "status": "open",
                "load_kg": ration_truck["load_kg"],
                "note": "Road is open for trucks.",
            }
        )
    for place in blocked_places:
        routes.append(
            {
                "from": depot,
                "to": place,
                "vehicle": "Truck",
                "status": "restricted",
                "load_kg": None,
                "note": "Truck unavailable. Road closed after the bridge.",
            }
        )
        pickup = next((vehicle for vehicle in vehicles if vehicle["kind"] == "pickup" and vehicle["status"] == "Assigned"), None)
        if pickup:
            routes.append(
                {
                    "from": depot,
                    "to": place,
                    "vehicle": pickup["name"],
                    "status": "pickup",
                    "load_kg": None,
                    "note": "Pickup required. Cargo weight was not stated in the messages.",
                }
            )

    restrictions = [{"place": road["place"], "detail": road["detail"], "source": road["source"]} for road in state["roads"]]
    markers = [
        {"name": depot, "kind": "depot", "position": _coord(depot)},
        {"name": school, "kind": "camp", "position": _coord(school)},
    ]
    for place in blocked_places:
        markers.append({"name": place, "kind": "restricted", "position": _coord(place)})
    markers.append({"name": "Bridge closure", "kind": "closure", "position": COORDS["bridge closure"]})
    for vehicle in vehicles:
        if vehicle["kind"] == "generator":
            anchor = state["medical"]["medicine_storage"] or school
        elif vehicle["status"] == "Assigned" and vehicle["kind"] == "pickup" and pickup_target:
            anchor = pickup_target
        elif vehicle["status"] == "Assigned":
            anchor = school
        else:
            anchor = depot
        markers.append(
            {
                "name": vehicle["name"],
                "kind": "vehicle",
                "position": _offset(_coord(anchor), len(markers)),
                "detail": vehicle["assignment"],
            }
        )

    map_routes = []
    if ration_truck:
        map_routes.append(
            {
                "name": f"{ration_truck['name']} to {school}",
                "positions": [_coord(depot), _coord(school)],
                "color": "#22C55E",
                "dash": False,
            }
        )
    for place in blocked_places:
        map_routes.append(
            {
                "name": f"Closed truck road to {place}",
                "positions": [_coord(depot), COORDS["bridge closure"], _coord(place)],
                "color": "#EF4444",
                "dash": True,
            }
        )
        map_routes.append(
            {
                "name": f"Pickup to {place}",
                "positions": [_coord(depot), [30.214, 71.5], _coord(place)],
                "color": "#F59E0B",
                "dash": False,
            }
        )

    return {
        "vehicles": vehicles,
        "routes": routes,
        "restrictions": restrictions,
        "map": {"center": MAP_CENTER, "markers": markers, "routes": map_routes},
    }


def _medical(state: dict) -> dict:
    doctor = state["medical"]["doctor"]
    return {
        "doctor": {
            "available_until": doctor["until"] if doctor else None,
            "available_until_label": doctor["until_label"] if doctor else None,
            "location": doctor["location"] if doctor else None,
            "source": doctor["source"] if doctor else None,
        },
        "vaccines": state["medical"]["vaccines"],
        "cold_chain": state["medical"]["cold_chain"] or state["medical"]["vaccines"],
        "generator_van": state["medical"]["generator_van"],
        "medicine_storage": state["medical"]["medicine_storage"],
        "sources": state["medical"]["sources"],
    }


def _budget(state: dict, food_cost: float, price_source: str | None) -> dict:
    items = []
    if food_cost:
        items.append(
            {
                "label": "Ration purchase",
                "fund": "food",
                "amount": food_cost,
                "source": price_source or "Food calculation",
            }
        )
    items.extend(state["expenses"])
    catalog = [
        ("food", "Food fund"),
        ("medical", "Medical fund"),
        ("shelter_transport", "Shelter/Transport fund"),
    ]
    funds = []
    for key, name in catalog:
        allocated = state["funds"].get(key)
        used = sum(item["amount"] for item in items if item["fund"] == key)
        remaining = None if allocated is None else allocated - used
        if allocated is None:
            status = "UNSTATED"
        elif used - allocated > 0.5:
            status = "OVER BUDGET"
        else:
            status = "VALID"
        funds.append(
            {
                "key": key,
                "name": name,
                "allocated": allocated,
                "used": used,
                "remaining": remaining,
                "status": status,
            }
        )
    return {"funds": funds, "items": items, "separation_valid": all(fund["status"] != "OVER BUDGET" for fund in funds)}


def _volunteers(state: dict, camps: list[dict], days: int) -> dict:
    count = state["volunteers"]["count"] or 0
    named = state["volunteers"]["named"]
    max_hours = state["volunteers"]["max_hours"] or 8
    names = []
    for person in named:
        if person["name"] not in names:
            names.append(person["name"])
    number = 1
    while len(names) < count:
        number += 1
        candidate = f"Volunteer {number}"
        if candidate not in names:
            names.append(candidate)
    posts = [camp["name"] for camp in camps]
    storage = state["medical"].get("medicine_storage")
    if storage and storage not in posts:
        posts.append(storage)
    if not posts:
        posts = ["Main Relief Zone"]

    fixed = {}
    for person in named:
        start, end = ("08:00", "16:00") if person["shift"] == "morning" else ("10:00", "18:00")
        fixed[person["name"]] = {"camp": person["camp"], "start": start, "end": end, "shift": person["shift"]}

    pool = [name for name in names if name not in fixed]
    roster = []
    minimum = state["volunteers"]["min_per_camp"] or 3
    for day in range(1, days + 1):
        needed = {post: minimum for post in posts}
        for name, slot in fixed.items():
            if slot["camp"] in needed:
                needed[slot["camp"]] = max(0, needed[slot["camp"]] - 1)
            roster.append(_shift(day, name, slot["camp"], slot["start"], slot["end"], max_hours))
        cursor = 0
        rotated = pool[day - 1 :] + pool[: day - 1] if pool else []
        for post in posts:
            while needed[post] > 0 and cursor < len(rotated):
                roster.append(_shift(day, rotated[cursor], post, "08:00", _end_label(8, max_hours), max_hours))
                needed[post] -= 1
                cursor += 1
    return {
        "count": count or len(names),
        "max_hours": max_hours,
        "min_per_camp": minimum,
        "named": [{"name": person["name"], "shift": person["shift"], "camp": person["camp"]} for person in named],
        "roster": roster,
    }


def _shift(day: int, name: str, camp: str, start: str, end: str, max_hours: int) -> dict:
    hours = min(8, max_hours)
    if hours < 8:
        end = _end_label(int(start[:2]), hours)
    return {
        "day": day,
        "name": name,
        "camp": camp,
        "start": start,
        "end": end,
        "hours": hours,
        "status": "VALID" if hours <= max_hours else "OVER LIMIT",
    }


def _end_label(start_hour: int, hours: int) -> str:
    return f"{(start_hour + hours) % 24:02d}:00"


def _rejected(state: dict) -> list[dict]:
    rows = []
    for claim in state["rejected_claims"]:
        actual_bit = f" (actual capacity {claim['actual_kg']}kg)" if claim.get("actual_kg") else ""
        rows.append(
            {
                "message": claim["raw"],
                "source": claim["source"],
                "rule": claim.get("rule", "MAX_TRUCK_CAPACITY_KG"),
                "explanation": (
                    f"{claim['name']} claim of {claim['capacity_kg']}kg exceeds the operational maximum of {MAX_TRUCK_KG}kg{actual_bit}. "
                    "The invalid claim was rejected from the transport plan."
                ),
                "status": "rejected",
            }
        )
    return rows


def _decisions(state, food, transport, budget, volunteers, families) -> list[dict]:
    decisions = []
    if state["family_conflict"]:
        official = next((item for item in state["family_reports"] if item["qualifier"] == "official"), None)
        field = next((item for item in state["family_reports"] if item["qualifier"] == "field"), None)
        decisions.append(
            {
                "id": "families",
                "module": "food",
                "decision": f"Use {families} families",
                "reasons": [
                    f"{field['source'] if field else 'Field contact'} reported {field['value'] if field else families} families",
                    f"{official['source'] if official else 'Official list'} reported {official['value'] if official else 'a lower count'} families",
                    "Safety rule selects the higher count",
                ],
                "sources": [item["source"] for item in state["family_reports"]],
            }
        )
    elif families:
        source = state["family_reports"][0]["source"] if state["family_reports"] else "messages"
        decisions.append(
            {
                "id": "families",
                "module": "food",
                "decision": f"Use {families} families",
                "reasons": [f"The only stated family count comes from {source}."],
                "sources": [source],
            }
        )

    if food["total_kg"]:
        price_bit = f" at {food['price_per_kg']:g} per kg" if food["price_per_kg"] is not None else ""
        if food.get("ration_basis") == "per_person":
            math_line = f"{food['people']} people × {food['ration_kg_per_person_day']:g}kg × {food['days']} days = {food['total_kg']:g}kg"
        else:
            math_line = f"{food['families']} families × {food['ration_kg_per_family_day']:g}kg × {food['days']} days = {food['total_kg']:g}kg"
        decisions.append(
            {
                "id": "ration",
                "module": "food",
                "decision": f"Order {food['total_kg']:g}kg of ration",
                "reasons": [
                    math_line,
                    f"Purchase cost is PKR {food['cost']:,.0f}{price_bit}",
                    "The cost is posted only to the food fund",
                ],
                "sources": [item["source"] for item in state["prices"]] or ["Food messages"],
            }
        )

    pickup_routes = [route for route in transport["routes"] if route["status"] == "pickup"]
    for route in pickup_routes:
        decisions.append(
            {
                "id": f"pickup-{route['to']}",
                "module": "transport",
                "decision": f"Use pickup for {route['to']}",
                "reasons": [
                    "Road closed after the bridge",
                    "Trucks cannot reach the location",
                    "Pickup is available",
                ],
                "sources": _unique([road["source"] for road in state["roads"]] + [vehicle["source"] for vehicle in state["vehicles"] if vehicle["kind"] == "pickup"]),
            }
        )

    decisions.append(
        {
            "id": "funds",
            "module": "budget",
            "decision": "Keep the three funds separate",
            "reasons": [
                "Food purchases stay on the food fund",
                "Medical invoices stay on the medical fund",
                "Camp setup and fuel stay on the shelter/transport fund",
            ],
            "sources": _unique([item["source"] for item in budget["items"]]),
        }
    )

    if state["medical"]["generator_van"]:
        decisions.append(
            {
                "id": "cold-chain",
                "module": "medical",
                "decision": "Assign the generator van to vaccine storage",
                "reasons": [
                    "Vaccines need an unbroken cold chain",
                    "The medical message requires a generator van",
                    f"Medicine storage stays at {state['medical']['medicine_storage'] or 'the stated store'}",
                ],
                "sources": state["medical"]["sources"],
            }
        )

    decisions.append(
        {
            "id": "shifts",
            "module": "volunteers",
            "decision": f"Cap every shift at {volunteers['max_hours']} hours",
            "reasons": [
                f"Nobody is booked above {volunteers['max_hours']} hours",
                f"Each camp keeps at least {volunteers['min_per_camp']} volunteers",
            ],
            "sources": _unique([person["source"] for person in state["volunteers"]["named"]]) or ["Volunteer messages"],
        }
    )
    return decisions


def _replay(messages, state, plan) -> list[dict]:
    channels = sorted({message["channel"] for message in messages})
    conflict = state["family_conflict"]
    conflict_line = conflict["resolution"] if conflict else "No competing figures were found."
    return [
        {"title": "Reading messages", "detail": f"{len(messages)} messages from {', '.join(channels) or 'the desk'}."},
        {"title": "Extracting facts", "detail": "Families, rations, funds, vehicles, medical constraints, and shifts."},
        {"title": "Finding conflicts", "detail": conflict_line},
        {"title": "Applying rules", "detail": f"Higher family count, separate funds, {MAX_TRUCK_KG}kg truck cap, and 8-hour shifts."},
        {"title": "Generating plan", "detail": f"{plan['meta']['days']}-day relief operation for {plan['stats']['families']} families."},
        {"title": "Validating", "detail": plan["validation"]["status"]},
    ]


def _briefing(plan: dict) -> str:
    stats = plan["stats"]
    return (
        f"Planned relief for {stats['families']} families ({stats['people']} people) "
        f"over {plan['meta']['days']} days. Food requirement is {stats['food_kg']:g} kg. "
        f"Validation: {plan['validation']['status']}."
    )


def _coord(name: str) -> list[float]:
    key = name.lower().strip()
    if key in COORDS:
        return list(COORDS[key])
    for known, point in COORDS.items():
        if known in key or key in known:
            return list(point)
    return list(MAP_CENTER)


def _offset(point: list[float], seed: int) -> list[float]:
    delta = ((seed % 5) - 2) * 0.004
    return [round(point[0] + delta, 5), round(point[1] + delta, 5)]


def _unique(values: list[str]) -> list[str]:
    result = []
    for value in values:
        if value and value not in result:
            result.append(value)
    return result
