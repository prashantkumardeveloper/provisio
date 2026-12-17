from app.main import (
    EmployeeAccessProfile,
    EntitlementInput,
    compute_risk_and_role_mining,
)


def test_detects_unusual_privileged_access_in_peer_group():
    employees = [
        EmployeeAccessProfile(
            employee_id="e1",
            employee_name="Alice",
            department="Engineering",
            position="Software Engineer",
            entitlements=[
                EntitlementInput(code="MAIL_USER", name="Mail User", sensitivity="LOW"),
                EntitlementInput(code="PROJ_DEV", name="Project Dev", sensitivity="MEDIUM"),
            ],
        ),
        EmployeeAccessProfile(
            employee_id="e2",
            employee_name="Bob",
            department="Engineering",
            position="Software Engineer",
            entitlements=[
                EntitlementInput(code="MAIL_USER", name="Mail User", sensitivity="LOW"),
                EntitlementInput(code="PROJ_DEV", name="Project Dev", sensitivity="MEDIUM"),
            ],
        ),
        EmployeeAccessProfile(
            employee_id="e3",
            employee_name="Charlie",
            department="Engineering",
            position="Software Engineer",
            entitlements=[
                EntitlementInput(code="MAIL_USER", name="Mail User", sensitivity="LOW"),
                EntitlementInput(code="PROJ_DEV", name="Project Dev", sensitivity="MEDIUM"),
            ],
        ),
        EmployeeAccessProfile(
            employee_id="e4",
            employee_name="Dave",
            department="Engineering",
            position="Software Engineer",
            entitlements=[
                EntitlementInput(code="MAIL_USER", name="Mail User", sensitivity="LOW"),
                EntitlementInput(code="PROJ_DEV", name="Project Dev", sensitivity="MEDIUM"),
                EntitlementInput(
                    code="CRM_ADMIN",
                    name="CRM Global Admin",
                    sensitivity="CRITICAL",
                    is_desired=False,
                ),
            ],
        ),
    ]

    result = compute_risk_and_role_mining(employees)
    assert result.analyzed_employees == 4
    assert len(result.findings) >= 1

    top = result.findings[0]
    assert top.employee_id == "e4"
    assert top.entitlement_code == "CRM_ADMIN"
    assert top.risk_score >= 70
    assert top.peer_support_pct == 25.0
    assert "Only 1 of 4 peers" in top.reason
    assert len(result.role_mining_suggestions) == 1
    suggestion = result.role_mining_suggestions[0]
    assert suggestion.department == "Engineering"
    assert any(c["code"] == "MAIL_USER" for c in suggestion.core_entitlements)
    assert any(o["code"] == "CRM_ADMIN" for o in suggestion.outlier_entitlements)
