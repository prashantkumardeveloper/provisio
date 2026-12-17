from __future__ import annotations

from collections import Counter, defaultdict
from typing import Literal

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.ensemble import IsolationForest

app = FastAPI(
    title="Provisio Risk Intelligence Service",
    description="AI/ML Peer-Group Anomaly Detection & Role-Mining Engine (Advisory Only)",
    version="1.0.0",
)

SENSITIVITY_WEIGHTS: dict[str, int] = {
    "LOW": 10,
    "MEDIUM": 25,
    "HIGH": 45,
    "CRITICAL": 65,
}


class EntitlementInput(BaseModel):
    code: str
    name: str
    sensitivity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "LOW"
    app_name: str = ""
    is_desired: bool = True


class EmployeeAccessProfile(BaseModel):
    employee_id: str
    employee_name: str
    department: str
    position: str
    entitlements: list[EntitlementInput] = Field(default_factory=list)


class RiskAnalysisRequest(BaseModel):
    employees: list[EmployeeAccessProfile]


class RiskFindingOutput(BaseModel):
    employee_id: str
    employee_name: str
    department: str
    position: str
    entitlement_code: str
    entitlement_name: str
    sensitivity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    risk_score: int
    ml_anomaly_score: float
    rule_score: int
    peer_support_pct: float
    peer_count: int
    peers_with_access: int
    reason: str


class RoleMiningSuggestion(BaseModel):
    department: str
    position: str
    suggested_bundle_name: str
    peer_count: int
    core_entitlements: list[dict[str, object]]
    outlier_entitlements: list[dict[str, object]]
    confidence: float


class RiskAnalysisResponse(BaseModel):
    model: str
    analyzed_employees: int
    findings: list[RiskFindingOutput]
    role_mining_suggestions: list[RoleMiningSuggestion]
    advisory_notice: str


def compute_risk_and_role_mining(
    employees: list[EmployeeAccessProfile],
) -> RiskAnalysisResponse:
    if not employees:
        return RiskAnalysisResponse(
            model="IsolationForest + PeerGroupRuleHybrid-v1",
            analyzed_employees=0,
            findings=[],
            role_mining_suggestions=[],
            advisory_notice=(
                "AI/ML scores and role-mining suggestions are advisory only. "
                "Deterministic security policies and maker-checker approvals govern all access decisions."
            ),
        )

    # Build peer groups: prefer (department, position), fall back to department if < 2 peers
    dept_pos_groups: dict[tuple[str, str], list[EmployeeAccessProfile]] = defaultdict(list)
    dept_groups: dict[str, list[EmployeeAccessProfile]] = defaultdict(list)
    all_entitlement_codes: list[str] = sorted(
        {ent.code for emp in employees for ent in emp.entitlements}
    )

    for emp in employees:
        dept_pos_groups[(emp.department, emp.position)].append(emp)
        dept_groups[emp.department].append(emp)

    # Build employee x entitlement feature matrix for IsolationForest
    ent_index = {code: idx for idx, code in enumerate(all_entitlement_codes)}
    departments = sorted(dept_groups.keys())
    dept_index = {d: idx for idx, d in enumerate(departments)}

    ml_scores_by_emp: dict[str, float] = {}
    if len(employees) >= 4 and len(all_entitlement_codes) >= 1:
        num_features = len(all_entitlement_codes) + len(departments)
        matrix = np.zeros((len(employees), num_features), dtype=float)
        for row_idx, emp in enumerate(employees):
            for ent in emp.entitlements:
                matrix[row_idx, ent_index[ent.code]] = 1.0
            matrix[row_idx, len(all_entitlement_codes) + dept_index[emp.department]] = 1.0

        iso = IsolationForest(
            n_estimators=100,
            contamination="auto",
            random_state=42,
        )
        iso.fit(matrix)
        # decision_function returns higher values for normal points and negative for outliers
        raw_decision = iso.decision_function(matrix)
        min_d = float(np.min(raw_decision))
        max_d = float(np.max(raw_decision))
        span = max(max_d - min_d, 1e-6)
        for idx, emp in enumerate(employees):
            # Invert and normalize to [0.05, 0.98]
            normalized = 1.0 - ((float(raw_decision[idx]) - min_d) / span)
            ml_scores_by_emp[emp.employee_id] = round(
                min(0.98, max(0.05, normalized)), 3
            )
    else:
        for emp in employees:
            ml_scores_by_emp[emp.employee_id] = 0.25

    findings: list[RiskFindingOutput] = []

    for emp in employees:
        peers = dept_pos_groups[(emp.department, emp.position)]
        peer_scope = f"{emp.position} in {emp.department}"
        if len(peers) < 2:
            peers = dept_groups[emp.department]
            peer_scope = f"{emp.department} department"

        peer_count = len(peers)
        peer_ent_counts: Counter[str] = Counter()
        for peer in peers:
            for p_ent in {e.code for e in peer.entitlements}:
                peer_ent_counts[p_ent] += 1

        emp_ml_score = ml_scores_by_emp.get(emp.employee_id, 0.25)

        for ent in emp.entitlements:
            holders = peer_ent_counts[ent.code]
            support_pct = round((holders / max(peer_count, 1)) * 100.0, 1)

            # Determine if this entitlement is unusual or excessive
            is_unusual = peer_count >= 2 and support_pct < 40.0
            is_non_desired = not ent.is_desired
            is_high_risk_sensitivity = ent.sensitivity in ("HIGH", "CRITICAL")

            if not (is_unusual or is_non_desired or (is_high_risk_sensitivity and support_pct < 70.0)):
                continue

            base_weight = SENSITIVITY_WEIGHTS.get(ent.sensitivity, 10)
            rarity_bonus = 0
            if peer_count >= 2:
                if support_pct <= 20.0:
                    rarity_bonus = 30
                elif support_pct < 40.0:
                    rarity_bonus = 18
                elif support_pct < 70.0:
                    rarity_bonus = 8
            drift_bonus = 15 if is_non_desired else 0
            rule_score = min(100, base_weight + rarity_bonus + drift_bonus)

            combined_score = int(
                round(min(100.0, 0.65 * rule_score + 0.35 * (emp_ml_score * 100.0)))
            )

            reasons: list[str] = []
            if peer_count >= 2 and support_pct < 50.0:
                reasons.append(
                    f"Only {holders} of {peer_count} peers ({support_pct}%) in {peer_scope} hold '{ent.name}'."
                )
            if is_non_desired:
                reasons.append(
                    "Grant is outside the employee's desired role-policy baseline (access drift)."
                )
            if is_high_risk_sensitivity:
                reasons.append(
                    f"Entitlement carries {ent.sensitivity} security sensitivity."
                )
            reasons.append(
                f"IsolationForest peer-deviation anomaly score: {emp_ml_score:.2f}."
            )

            findings.append(
                RiskFindingOutput(
                    employee_id=emp.employee_id,
                    employee_name=emp.employee_name,
                    department=emp.department,
                    position=emp.position,
                    entitlement_code=ent.code,
                    entitlement_name=ent.name,
                    sensitivity=ent.sensitivity,
                    risk_score=combined_score,
                    ml_anomaly_score=emp_ml_score,
                    rule_score=rule_score,
                    peer_support_pct=support_pct,
                    peer_count=peer_count,
                    peers_with_access=holders,
                    reason=" ".join(reasons),
                )
            )

    findings.sort(key=lambda f: f.risk_score, reverse=True)

    # Role-mining suggestions across (department, position) groups with >= 2 employees
    role_suggestions: list[RoleMiningSuggestion] = []
    for (dept, pos), group in sorted(dept_pos_groups.items()):
        if len(group) < 2:
            continue
        ent_meta: dict[str, EntitlementInput] = {}
        counts: Counter[str] = Counter()
        for member in group:
            seen_codes = set()
            for ent in member.entitlements:
                ent_meta[ent.code] = ent
                if ent.code not in seen_codes:
                    counts[ent.code] += 1
                    seen_codes.add(ent.code)

        core_ents: list[dict[str, object]] = []
        outlier_ents: list[dict[str, object]] = []
        for code, count in counts.most_common():
            pct = round((count / len(group)) * 100.0, 1)
            meta = ent_meta[code]
            item = {
                "code": code,
                "name": meta.name,
                "sensitivity": meta.sensitivity,
                "adoption_pct": pct,
                "holder_count": count,
            }
            if pct >= 60.0:
                core_ents.append(item)
            elif pct <= 35.0:
                outlier_ents.append(item)

        if core_ents:
            avg_adoption = sum(float(c["adoption_pct"]) for c in core_ents) / len(core_ents)
            role_suggestions.append(
                RoleMiningSuggestion(
                    department=dept,
                    position=pos,
                    suggested_bundle_name=f"{dept} · {pos} Baseline Policy",
                    peer_count=len(group),
                    core_entitlements=core_ents,
                    outlier_entitlements=outlier_ents,
                    confidence=round(min(0.99, avg_adoption / 100.0), 2),
                )
            )

    return RiskAnalysisResponse(
        model="IsolationForest + PeerGroupRuleHybrid-v1",
        analyzed_employees=len(employees),
        findings=findings,
        role_mining_suggestions=role_suggestions,
        advisory_notice=(
            "AI/ML scores and role-mining suggestions are advisory only. "
            "Deterministic security policies and maker-checker approvals govern all access decisions."
        ),
    )


@app.get("/health")
def health():
    return {"status": "healthy", "service": "provisio-ml-risk-intelligence", "engine": "scikit-learn"}


@app.post("/analyze/risk", response_model=RiskAnalysisResponse)
def analyze_risk(payload: RiskAnalysisRequest):
    return compute_risk_and_role_mining(payload.employees)
