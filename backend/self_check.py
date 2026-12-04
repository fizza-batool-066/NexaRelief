"""Run the Mehrpur sample and all 5 specification test cases through the rule engine."""

import asyncio
from pathlib import Path

from ai_service import local_answer
from main import _operate
from planner import changed_modules, update_note


async def main() -> None:
    root = Path(__file__).parent
    sample = (root / "sample_messages.txt").read_text(encoding="utf-8")
    update = (root / "sample_update.txt").read_text(encoding="utf-8")

    # Full Mehrpur scenario
    plan, traces, mode, _note = await _operate(sample, None, None, 0)
    assert mode == "local"
    assert plan["stats"]["families"] == 112
    assert plan["stats"]["people"] == 560
    assert plan["food"]["total_kg"] == 1680
    assert plan["food"]["price_per_kg"] == 260
    assert plan["food"]["cost"] == 436800
    assert plan["validation"]["valid"] is True
    assert plan["validation"]["status"] == "PLAN VALID"
    assert plan["rejected"] and "10000" in plan["rejected"][0]["message"]
    assert any(d["decision"] == "Use pickup for BHU grounds" for d in plan["decisions"])

    # TEST CASE 1: Normal valid scenario (112 families, 5 people/family, 3kg/person/day, 260/kg, Road open, 24 volunteers)
    tc1 = (
        "Location: Mehrpur\n"
        "112 families\n"
        "5 people/family\n"
        "3kg ration/person/day\n"
        "260/kg price\n"
        "Road open\n"
        "24 volunteers\n"
        "Doctor available: 8AM-6PM\n"
    )
    p1, _t1, _m1, _n1 = await _operate(tc1, None, None, 0)
    assert p1["stats"]["families"] == 112, p1["stats"]
    assert p1["stats"]["people"] == 560, p1["stats"]
    assert p1["food"]["total_kg"] == 8400, p1["food"]
    assert p1["food"]["cost"] == 2184000, p1["food"]
    assert p1["stats"]["volunteers"] == 24
    assert max(s["hours"] for s in p1["volunteers"]["roster"]) <= 8
    assert p1["validation"]["valid"] is True, p1["validation"]

    # TEST CASE 2: Conflict resolution (96 vs 112 -> select 112 + explanation)
    tc2 = (
        "Message 1: 96 families\n"
        "Message 2: 112 families\n"
        "3kg ration/person/day\n"
        "260/kg price\n"
    )
    p2, _t2, _m2, _n2 = await _operate(tc2, None, None, 0)
    assert p2["stats"]["families"] == 112
    assert p2["conflicts"], "Expected conflict record"
    assert p2["conflicts"][0]["conflict"] == "families"
    assert p2["conflicts"][0]["values"] == [96, 112]
    assert p2["conflicts"][0]["selected"] == 112
    assert "Higher count" in p2["conflicts"][0]["reason"]
    ans2 = local_answer("Why did you select 112 families?", p2)
    assert "112" in ans2 and "96" in ans2

    # TEST CASE 3: Invalid transport (Truck capacity claim: 10000kg, Actual: 1000kg -> reject claim, keep actual)
    tc3 = (
        "112 families\n"
        "3kg ration/person/day\n"
        "260/kg price\n"
        "Truck capacity claim: 10000kg.\n"
        "Actual: 1000kg.\n"
    )
    p3, _t3, _m3, _n3 = await _operate(tc3, None, None, 0)
    assert p3["rejected"], "Expected 10000kg claim to be rejected"
    assert "10000" in p3["rejected"][0]["message"]
    assert any(v["capacity_kg"] == 1000 for v in p3["transport"]["vehicles"])

    # TEST CASE 4: Road blockage (Road after bridge closed. BHU accessible only by pickup.)
    tc4 = (
        "112 families\n"
        "3kg ration/person/day\n"
        "260/kg price\n"
        "Road after bridge closed.\n"
        "BHU accessible only by pickup.\n"
    )
    p4, _t4, _m4, _n4 = await _operate(tc4, None, None, 0)
    assert p4["extraction"]["road_status"] == "closed"
    assert any(v["kind"] == "pickup" and v["status"] == "Assigned" for v in p4["transport"]["vehicles"])
    assert any("pickup" in d["decision"].lower() and "BHU" in d["decision"] for d in p4["decisions"])

    # TEST CASE 5: Live update (260/kg -> 280/kg updates ONLY Food and Budget)
    updated, new_traces, _m5, _n5 = await _operate(update, p1, None, len(_t1))
    changed = changed_modules(p1, updated)
    assert changed == ["food", "budget"], changed
    assert updated["food"]["price_per_kg"] == 280
    assert updated["food"]["cost"] == 8400 * 280
    assert updated["shelter"] == p1["shelter"]
    assert updated["transport"] == p1["transport"]
    assert updated["medical"] == p1["medical"]
    assert updated["volunteers"] == p1["volunteers"]
    assert "Food updated" in update_note(changed) and "Budget updated" in update_note(changed)
    assert new_traces[0]["call"] == len(_t1) + 1

    print("ALL 5 TEST CASES + MEHRPUR SELF-CHECK PASSED")
    print(f"Test Case 1: {p1['stats']['families']} families, {p1['stats']['people']} people, {p1['food']['total_kg']}kg, Rs {p1['food']['cost']:,}, {p1['validation']['status']}")
    print(f"Test Case 2: conflict {p2['conflicts'][0]['values']} -> selected {p2['conflicts'][0]['selected']}")
    print(f"Test Case 3: rejected '{p3['rejected'][0]['message']}'")
    print(f"Test Case 4: pickup assigned for BHU ({p4['validation']['status']})")
    print(f"Test Case 5: updated modules = {changed}, new cost = Rs {updated['food']['cost']:,}")


if __name__ == "__main__":
    asyncio.run(main())
