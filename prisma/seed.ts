import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Provisio enterprise database...");

  // Clean existing tables in dependency-safe order for idempotent re-seeding
  await prisma.riskFinding.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.auditEvent.deleteMany();
  await prisma.reviewItem.deleteMany();
  await prisma.reviewCampaign.deleteMany();
  await prisma.connectorRun.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.workflowStep.deleteMany();
  await prisma.accessGrant.deleteMany();
  await prisma.workflowInstance.deleteMany();
  await prisma.connectedAppAccount.deleteMany();
  await prisma.employeeRole.deleteMany();
  await prisma.roleEntitlement.deleteMany();
  await prisma.entitlement.deleteMany();
  await prisma.connectedApp.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.updateMany({ data: { managerId: null } });
  await prisma.employee.deleteMany();
  await prisma.position.deleteMany();
  await prisma.role.deleteMany();
  await prisma.department.deleteMany();

  // 1. Connected Mock SaaS Apps (SCIM 2.0)
  const appMail = await prisma.connectedApp.create({
    data: {
      slug: "provisio-mail",
      name: "Provisio Mail",
      category: "Communication & Identity",
      description:
        "Simulated enterprise email & calendar SaaS connector supporting SCIM 2.0 Users and Distribution Groups.",
      scimBaseUrl: "/api/scim/v2/provisio-mail",
      isMock: true,
      healthStatus: "HEALTHY",
      simulateFailure: false,
      simulateSlowMs: 0,
      lastHealthCheck: new Date(),
    },
  });

  const appCrm = await prisma.connectedApp.create({
    data: {
      slug: "provisio-crm",
      name: "Provisio CRM",
      category: "Revenue & Customer Data",
      description:
        "Simulated CRM & customer billing platform supporting SCIM 2.0 provisioning and privilege groups.",
      scimBaseUrl: "/api/scim/v2/provisio-crm",
      isMock: true,
      healthStatus: "HEALTHY",
      simulateFailure: false,
      simulateSlowMs: 0,
      lastHealthCheck: new Date(),
    },
  });

  const appWorkspace = await prisma.connectedApp.create({
    data: {
      slug: "provisio-workspace",
      name: "Provisio Project Workspace",
      category: "Engineering & Collaboration",
      description:
        "Simulated engineering & project workspace connector with SCIM 2.0 repositories, boards, and admin roles.",
      scimBaseUrl: "/api/scim/v2/provisio-workspace",
      isMock: true,
      healthStatus: "HEALTHY",
      simulateFailure: false,
      simulateSlowMs: 0,
      lastHealthCheck: new Date(),
    },
  });

  // 2. Entitlements across the 3 SCIM apps
  const entitlements = await Promise.all([
    prisma.entitlement.create({
      data: {
        code: "MAIL_STANDARD",
        name: "Enterprise Mailbox Standard",
        description: "Standard corporate email account & calendar sync.",
        appId: appMail.id,
        resourceType: "LICENSE",
        scimGroupName: "mail-users",
        sensitivity: "LOW",
        requiresApproval: false,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "MAIL_EXEC_ARCHIVE",
        name: "Executive Legal Hold & Archive",
        description: "Access to organization-wide legal hold mail archives.",
        appId: appMail.id,
        resourceType: "PRIVILEGE",
        scimGroupName: "mail-legal-archive",
        sensitivity: "HIGH",
        requiresApproval: true,
        defaultExpiryDays: 90,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "MAIL_ADMIN",
        name: "Mail Exchange Administrator",
        description: "Full domain routing and mailbox administration.",
        appId: appMail.id,
        resourceType: "ADMIN_ROLE",
        scimGroupName: "mail-admins",
        sensitivity: "CRITICAL",
        requiresApproval: true,
        defaultExpiryDays: 60,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "CRM_READ_ONLY",
        name: "CRM Account Viewer",
        description: "Read-only access to customer accounts and pipelines.",
        appId: appCrm.id,
        resourceType: "PERMISSION",
        scimGroupName: "crm-viewers",
        sensitivity: "LOW",
        requiresApproval: false,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "CRM_DEAL_EDITOR",
        name: "CRM Opportunity & Pipeline Editor",
        description: "Create and edit customer deals, quotes, and forecasts.",
        appId: appCrm.id,
        resourceType: "PERMISSION",
        scimGroupName: "crm-sales-editors",
        sensitivity: "MEDIUM",
        requiresApproval: false,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "CRM_BILLING_EXPORT",
        name: "CRM Financial & Invoice Export",
        description: "Export sensitive customer billing and payment records.",
        appId: appCrm.id,
        resourceType: "PRIVILEGE",
        scimGroupName: "crm-finance-export",
        sensitivity: "HIGH",
        requiresApproval: true,
        defaultExpiryDays: 90,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "CRM_GLOBAL_ADMIN",
        name: "CRM Global Super Admin",
        description: "Unrestricted CRM tenant configuration and PII export.",
        appId: appCrm.id,
        resourceType: "ADMIN_ROLE",
        scimGroupName: "crm-global-admins",
        sensitivity: "CRITICAL",
        requiresApproval: true,
        defaultExpiryDays: 30,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "WS_MEMBER",
        name: "Workspace Collaborator",
        description: "Standard access to project boards, docs, and wikis.",
        appId: appWorkspace.id,
        resourceType: "LICENSE",
        scimGroupName: "workspace-members",
        sensitivity: "LOW",
        requiresApproval: false,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "WS_ENG_REPO",
        name: "Engineering Source Repositories",
        description: "Read/write access to core product source code repositories.",
        appId: appWorkspace.id,
        resourceType: "PERMISSION",
        scimGroupName: "workspace-eng-repos",
        sensitivity: "MEDIUM",
        requiresApproval: false,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "WS_PROD_DEPLOY",
        name: "Production Deployment Approver",
        description: "Trigger and approve production release pipelines.",
        appId: appWorkspace.id,
        resourceType: "PRIVILEGE",
        scimGroupName: "workspace-prod-deploy",
        sensitivity: "HIGH",
        requiresApproval: true,
        defaultExpiryDays: 180,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "WS_SECURITY_AUDIT",
        name: "Security Telemetry & Vault Audit",
        description: "Access to security logs, secret audit trails, and SIEM feeds.",
        appId: appWorkspace.id,
        resourceType: "PRIVILEGE",
        scimGroupName: "workspace-sec-audit",
        sensitivity: "HIGH",
        requiresApproval: true,
      },
    }),
    prisma.entitlement.create({
      data: {
        code: "WS_TENANT_OWNER",
        name: "Workspace Organization Owner",
        description: "Root administrative control over workspace SSO and billing.",
        appId: appWorkspace.id,
        resourceType: "ADMIN_ROLE",
        scimGroupName: "workspace-owners",
        sensitivity: "CRITICAL",
        requiresApproval: true,
        defaultExpiryDays: 30,
      },
    }),
  ]);

  const entByCode = Object.fromEntries(entitlements.map((e) => [e.code, e]));

  // 3. Departments
  const deptEng = await prisma.department.create({
    data: {
      code: "ENG",
      name: "Engineering",
      description: "Core Platform, Infrastructure & Product Engineering",
      costCenter: "CC-100",
    },
  });
  const deptSales = await prisma.department.create({
    data: {
      code: "SLS",
      name: "Sales & Growth",
      description: "Enterprise Account Executives and Revenue Operations",
      costCenter: "CC-200",
    },
  });
  const deptFin = await prisma.department.create({
    data: {
      code: "FIN",
      name: "Finance & Operations",
      description: "Corporate Finance, Payroll, Procurement & Legal",
      costCenter: "CC-300",
    },
  });
  const deptSec = await prisma.department.create({
    data: {
      code: "SEC",
      name: "Security & Compliance",
      description: "Identity Governance, AppSec & Compliance Audit",
      costCenter: "CC-400",
    },
  });
  const deptHr = await prisma.department.create({
    data: {
      code: "HR",
      name: "People & HR",
      description: "Talent Acquisition, People Operations & Employee Experience",
      costCenter: "CC-500",
    },
  });

  // 4. Roles + RoleEntitlements
  const roleEng = await prisma.role.create({
    data: {
      code: "ROLE_SWE",
      name: "Software Engineer",
      description: "Standard engineering access across mail and source repositories.",
      departmentId: deptEng.id,
      isPrivileged: false,
      riskLevel: "MEDIUM",
    },
  });
  const roleSeniorEng = await prisma.role.create({
    data: {
      code: "ROLE_STAFF_ENG",
      name: "Staff Platform Engineer",
      description: "Senior engineering access including production deployment approvals.",
      departmentId: deptEng.id,
      isPrivileged: true,
      riskLevel: "HIGH",
    },
  });
  const roleSales = await prisma.role.create({
    data: {
      code: "ROLE_AE",
      name: "Account Executive",
      description: "Sales pipeline, CRM opportunity editing, and mail.",
      departmentId: deptSales.id,
      isPrivileged: false,
      riskLevel: "MEDIUM",
    },
  });
  const roleFinance = await prisma.role.create({
    data: {
      code: "ROLE_FIN_CTRL",
      name: "Finance Controller",
      description: "Customer billing exports, CRM viewer, and workspace collaboration.",
      departmentId: deptFin.id,
      isPrivileged: true,
      riskLevel: "HIGH",
    },
  });
  const roleSecAnalyst = await prisma.role.create({
    data: {
      code: "ROLE_SEC_ANALYST",
      name: "Security & Governance Analyst",
      description: "Audit telemetry, legal mail archive, and CRM read-only inspection.",
      departmentId: deptSec.id,
      isPrivileged: true,
      riskLevel: "HIGH",
    },
  });
  const roleHrMgr = await prisma.role.create({
    data: {
      code: "ROLE_HR_OPS",
      name: "People Operations Specialist",
      description: "Standard enterprise mail and workspace collaboration.",
      departmentId: deptHr.id,
      isPrivileged: false,
      riskLevel: "LOW",
    },
  });

  const roleEntitlementPairs: Array<[string, string[]]> = [
    [roleEng.id, ["MAIL_STANDARD", "WS_MEMBER", "WS_ENG_REPO"]],
    [
      roleSeniorEng.id,
      ["MAIL_STANDARD", "WS_MEMBER", "WS_ENG_REPO", "WS_PROD_DEPLOY"],
    ],
    [roleSales.id, ["MAIL_STANDARD", "WS_MEMBER", "CRM_READ_ONLY", "CRM_DEAL_EDITOR"]],
    [roleFinance.id, ["MAIL_STANDARD", "WS_MEMBER", "CRM_READ_ONLY", "CRM_BILLING_EXPORT"]],
    [
      roleSecAnalyst.id,
      ["MAIL_STANDARD", "WS_MEMBER", "WS_SECURITY_AUDIT", "CRM_READ_ONLY"],
    ],
    [roleHrMgr.id, ["MAIL_STANDARD", "WS_MEMBER"]],
  ];

  for (const [roleId, codes] of roleEntitlementPairs) {
    for (const code of codes) {
      await prisma.roleEntitlement.create({
        data: {
          roleId,
          entitlementId: entByCode[code].id,
          isRequired: true,
        },
      });
    }
  }

  // 5. Positions
  const posSwe = await prisma.position.create({
    data: {
      code: "POS_SWE",
      title: "Software Engineer",
      level: "IC3",
      departmentId: deptEng.id,
      defaultRoleId: roleEng.id,
    },
  });
  const posStaffEng = await prisma.position.create({
    data: {
      code: "POS_STAFF_ENG",
      title: "Staff Platform Engineer",
      level: "IC5",
      departmentId: deptEng.id,
      defaultRoleId: roleSeniorEng.id,
    },
  });
  const posEngMgr = await prisma.position.create({
    data: {
      code: "POS_ENG_MGR",
      title: "Engineering Manager",
      level: "M2",
      departmentId: deptEng.id,
      defaultRoleId: roleSeniorEng.id,
    },
  });
  const posAe = await prisma.position.create({
    data: {
      code: "POS_AE",
      title: "Account Executive",
      level: "IC3",
      departmentId: deptSales.id,
      defaultRoleId: roleSales.id,
    },
  });
  const posFinCtrl = await prisma.position.create({
    data: {
      code: "POS_FIN_CTRL",
      title: "Finance Controller",
      level: "IC4",
      departmentId: deptFin.id,
      defaultRoleId: roleFinance.id,
    },
  });
  const posSec = await prisma.position.create({
    data: {
      code: "POS_SEC_ANALYST",
      title: "Security Analyst",
      level: "IC4",
      departmentId: deptSec.id,
      defaultRoleId: roleSecAnalyst.id,
    },
  });
  const posHr = await prisma.position.create({
    data: {
      code: "POS_HR_MGR",
      title: "HR Operations Manager",
      level: "M1",
      departmentId: deptHr.id,
      defaultRoleId: roleHrMgr.id,
    },
  });

  // 6. Employees
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000);
  const daysAhead = (d: number) => new Date(now.getTime() + d * 86400_000);

  // Leadership / Managers first
  const empAdmin = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1001",
      firstName: "Aarav",
      lastName: "Mehta",
      email: "admin@provisio.io",
      departmentId: deptSec.id,
      positionId: posSec.id,
      status: "ACTIVE",
      hireDate: daysAgo(420),
      location: "Bengaluru, IN",
    },
  });
  const empEngMgr = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1002",
      firstName: "Elena",
      lastName: "Rostova",
      email: "manager@provisio.io",
      departmentId: deptEng.id,
      positionId: posEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(365),
      location: "San Francisco, US",
    },
  });
  const empHr = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1003",
      firstName: "Maya",
      lastName: "Lin",
      email: "hr@provisio.io",
      departmentId: deptHr.id,
      positionId: posHr.id,
      status: "ACTIVE",
      hireDate: daysAgo(310),
      location: "New York, US",
    },
  });
  const empSec = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1004",
      firstName: "Marcus",
      lastName: "Vance",
      email: "security@provisio.io",
      departmentId: deptSec.id,
      positionId: posSec.id,
      managerId: empAdmin.id,
      status: "ACTIVE",
      hireDate: daysAgo(290),
      location: "London, UK",
    },
  });
  const empSelf = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1005",
      firstName: "Rohan",
      lastName: "Kapoor",
      email: "employee@provisio.io",
      departmentId: deptEng.id,
      positionId: posSwe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(180),
      location: "Bengaluru, IN",
    },
  });

  await prisma.department.update({
    where: { id: deptEng.id },
    data: { managerId: empEngMgr.id },
  });
  await prisma.department.update({
    where: { id: deptHr.id },
    data: { managerId: empHr.id },
  });
  await prisma.department.update({
    where: { id: deptSec.id },
    data: { managerId: empAdmin.id },
  });

  // Additional realistic peer employees across departments
  const empSwe2 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1006",
      firstName: "Sofia",
      lastName: "Alvarez",
      email: "sofia.alvarez@provisio.io",
      departmentId: deptEng.id,
      positionId: posSwe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(210),
      location: "Austin, US",
    },
  });
  const empSwe3 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1007",
      firstName: "Liam",
      lastName: "O'Connor",
      email: "liam.oconnor@provisio.io",
      departmentId: deptEng.id,
      positionId: posSwe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(155),
      location: "Dublin, IE",
    },
  });
  const empSwe4 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1008",
      firstName: "Neha",
      lastName: "Verma",
      email: "neha.verma@provisio.io",
      departmentId: deptEng.id,
      positionId: posSwe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(140),
      location: "Bengaluru, IN",
    },
  });
  const empSwe5 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1009",
      firstName: "David",
      lastName: "Kim",
      email: "david.kim@provisio.io",
      departmentId: deptEng.id,
      positionId: posStaffEng.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(320),
      location: "Seattle, US",
    },
  });
  const empSales1 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1010",
      firstName: "Chloe",
      lastName: "Dubois",
      email: "chloe.dubois@provisio.io",
      departmentId: deptSales.id,
      positionId: posAe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(240),
      location: "Paris, FR",
    },
  });
  const empSales2 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1011",
      firstName: "Noah",
      lastName: "Patel",
      email: "noah.patel@provisio.io",
      departmentId: deptSales.id,
      positionId: posAe.id,
      managerId: empEngMgr.id,
      status: "ACTIVE",
      hireDate: daysAgo(195),
      location: "New York, US",
    },
  });
  const empFin1 = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1012",
      firstName: "Hannah",
      lastName: "Becker",
      email: "hannah.becker@provisio.io",
      departmentId: deptFin.id,
      positionId: posFinCtrl.id,
      managerId: empHr.id,
      status: "ACTIVE",
      hireDate: daysAgo(275),
      location: "Berlin, DE",
    },
  });

  // Special lifecycle state employees
  const empJoiner = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1013",
      firstName: "Zara",
      lastName: "Siddiqui",
      email: "zara.siddiqui@provisio.io",
      departmentId: deptEng.id,
      positionId: posStaffEng.id,
      managerId: empEngMgr.id,
      status: "PRE_HIRE",
      hireDate: daysAhead(2),
      location: "Bengaluru, IN",
    },
  });
  const empMover = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1014",
      firstName: "Ethan",
      lastName: "Brooks",
      email: "ethan.brooks@provisio.io",
      departmentId: deptEng.id,
      positionId: posSwe.id,
      managerId: empEngMgr.id,
      status: "TRANSFERRING",
      hireDate: daysAgo(170),
      location: "Austin, US",
    },
  });
  const empLeaver = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1015",
      firstName: "Vikram",
      lastName: "Rao",
      email: "vikram.rao@provisio.io",
      departmentId: deptSales.id,
      positionId: posAe.id,
      managerId: empEngMgr.id,
      status: "OFFBOARDING",
      hireDate: daysAgo(300),
      terminationDate: now,
      location: "Mumbai, IN",
    },
  });
  const empTerminated = await prisma.employee.create({
    data: {
      employeeCode: "EMP-1016",
      firstName: "Clara",
      lastName: "Jensen",
      email: "clara.jensen@provisio.io",
      departmentId: deptSales.id,
      positionId: posAe.id,
      managerId: empHr.id,
      status: "TERMINATED",
      hireDate: daysAgo(400),
      terminationDate: daysAgo(12),
      location: "Copenhagen, DK",
    },
  });

  // 7. Users (5 demo login accounts, one per role)
  const demoPasswordHash = hashPassword("Provisio@2026");

  const userAdmin = await prisma.user.create({
    data: {
      email: "admin@provisio.io",
      name: "Aarav Mehta (IT Admin)",
      passwordHash: demoPasswordHash,
      role: "ADMIN",
      employeeId: empAdmin.id,
    },
  });
  const userHr = await prisma.user.create({
    data: {
      email: "hr@provisio.io",
      name: "Maya Lin (HR Manager)",
      passwordHash: demoPasswordHash,
      role: "HR",
      employeeId: empHr.id,
    },
  });
  const userMgr = await prisma.user.create({
    data: {
      email: "manager@provisio.io",
      name: "Elena Rostova (Eng Manager)",
      passwordHash: demoPasswordHash,
      role: "MANAGER",
      employeeId: empEngMgr.id,
    },
  });
  const userSec = await prisma.user.create({
    data: {
      email: "security@provisio.io",
      name: "Marcus Vance (Security Analyst)",
      passwordHash: demoPasswordHash,
      role: "SECURITY_ANALYST",
      employeeId: empSec.id,
    },
  });
  await prisma.user.create({
    data: {
      email: "employee@provisio.io",
      name: "Rohan Kapoor (Employee)",
      passwordHash: demoPasswordHash,
      role: "EMPLOYEE",
      employeeId: empSelf.id,
    },
  });

  // 8. Assign Desired Roles & Actual Access Grants + SCIM Accounts
  const employeeRoleAssignments: Array<{
    emp: typeof empAdmin;
    roleId: string;
    extraCodes?: string[];
    expiringCode?: string;
  }> = [
    { emp: empAdmin, roleId: roleSecAnalyst.id, extraCodes: ["MAIL_ADMIN", "WS_TENANT_OWNER"] },
    { emp: empEngMgr, roleId: roleSeniorEng.id },
    { emp: empHr, roleId: roleHrMgr.id },
    { emp: empSec, roleId: roleSecAnalyst.id, extraCodes: ["MAIL_EXEC_ARCHIVE"] },
    { emp: empSelf, roleId: roleEng.id },
    { emp: empSwe2, roleId: roleEng.id },
    { emp: empSwe3, roleId: roleEng.id },
    // Neha has excess non-desired privileges for AI/ML anomaly detection!
    { emp: empSwe4, roleId: roleEng.id, extraCodes: ["CRM_GLOBAL_ADMIN", "CRM_BILLING_EXPORT"], expiringCode: "CRM_BILLING_EXPORT" },
    { emp: empSwe5, roleId: roleSeniorEng.id },
    { emp: empSales1, roleId: roleSales.id },
    { emp: empSales2, roleId: roleSales.id },
    { emp: empFin1, roleId: roleFinance.id },
    // Joiner has desired role assigned, no active grants yet
    { emp: empJoiner, roleId: roleSeniorEng.id },
    // Mover moved from Sales -> Engineering: has old Sales grants pending revocation + new Eng grants
    { emp: empMover, roleId: roleEng.id, extraCodes: ["CRM_DEAL_EDITOR"] },
    // Leaver still has 1 active CRM grant while Mail/Workspace deactivated
    { emp: empLeaver, roleId: roleSales.id },
  ];

  const roleCodeMap: Record<string, string[]> = {
    [roleEng.id]: ["MAIL_STANDARD", "WS_MEMBER", "WS_ENG_REPO"],
    [roleSeniorEng.id]: ["MAIL_STANDARD", "WS_MEMBER", "WS_ENG_REPO", "WS_PROD_DEPLOY"],
    [roleSales.id]: ["MAIL_STANDARD", "WS_MEMBER", "CRM_READ_ONLY", "CRM_DEAL_EDITOR"],
    [roleFinance.id]: ["MAIL_STANDARD", "WS_MEMBER", "CRM_READ_ONLY", "CRM_BILLING_EXPORT"],
    [roleSecAnalyst.id]: ["MAIL_STANDARD", "WS_MEMBER", "WS_SECURITY_AUDIT", "CRM_READ_ONLY"],
    [roleHrMgr.id]: ["MAIL_STANDARD", "WS_MEMBER"],
  };

  const trackedGrants: Record<string, string> = {};

  for (const item of employeeRoleAssignments) {
    await prisma.employeeRole.create({
      data: {
        employeeId: item.emp.id,
        roleId: item.roleId,
        isPrimary: true,
      },
    });

    if (item.emp.id === empJoiner.id) continue;

    const baseCodes = roleCodeMap[item.roleId] ?? [];
    const allCodes = [...new Set([...baseCodes, ...(item.extraCodes ?? [])])];

    for (const code of allCodes) {
      const ent = entByCode[code];
      const isLeaverRemaining =
        item.emp.id === empLeaver.id && code === "CRM_DEAL_EDITOR";
      const isLeaverRevoked =
        item.emp.id === empLeaver.id && code !== "CRM_DEAL_EDITOR";
      const isMoverOld =
        item.emp.id === empMover.id && code === "CRM_DEAL_EDITOR";

      const grant = await prisma.accessGrant.create({
        data: {
          employeeId: item.emp.id,
          entitlementId: ent.id,
          source: item.extraCodes?.includes(code) ? "DIRECT_REQUEST" : "ROLE_POLICY",
          status: isLeaverRevoked
            ? "REVOKED"
            : isMoverOld
              ? "PENDING_REVOCATION"
              : "ACTIVE",
          grantedById: userAdmin.id,
          grantedAt: daysAgo(60),
          expiresAt:
            item.expiringCode === code
              ? daysAhead(5)
              : ent.defaultExpiryDays
                ? daysAhead(ent.defaultExpiryDays)
                : null,
          scheduledRevokeAt: isMoverOld ? daysAhead(3) : null,
          revokedAt: isLeaverRevoked ? now : null,
          revokedReason: isLeaverRevoked ? "Automated leaver offboarding" : null,
        },
      });
      if (item.emp.id === empSwe4.id && code === "CRM_GLOBAL_ADMIN") {
        trackedGrants["neha_crm_admin"] = grant.id;
      }
      if (item.emp.id === empSwe4.id && code === "CRM_BILLING_EXPORT") {
        trackedGrants["neha_crm_billing"] = grant.id;
      }
      if (item.emp.id === empMover.id && code === "CRM_DEAL_EDITOR") {
        trackedGrants["ethan_crm_deal"] = grant.id;
      }
      if (isLeaverRemaining) {
        trackedGrants["vikram_crm_deal"] = grant.id;
      }
    }

    // Provision SCIM accounts for active/transferring/offboarding employees
    const appsForUser = [appMail, appWorkspace];
    if (
      allCodes.some((c) => c.startsWith("CRM_")) ||
      item.emp.departmentId === deptSales.id
    ) {
      appsForUser.push(appCrm);
    }

    for (const app of appsForUser) {
      const groups = allCodes
        .filter((c) => entByCode[c].appId === app.id)
        .map((c) => entByCode[c].scimGroupName || c);

      const isDeactivated =
        item.emp.id === empLeaver.id && app.id !== appCrm.id;

      await prisma.connectedAppAccount.create({
        data: {
          appId: app.id,
          employeeId: item.emp.id,
          externalId: `scim-${app.slug}-${item.emp.employeeCode.toLowerCase()}`,
          username: item.emp.email.split("@")[0],
          email: item.emp.email,
          displayName: `${item.emp.firstName} ${item.emp.lastName}`,
          status: isDeactivated ? "DEACTIVATED" : "ACTIVE",
          groups: isDeactivated ? [] : groups,
        },
      });
    }
  }

  // Terminated employee has deactivated SCIM accounts and revoked historical grant
  await prisma.accessGrant.create({
    data: {
      employeeId: empTerminated.id,
      entitlementId: entByCode["MAIL_STANDARD"].id,
      source: "ROLE_POLICY",
      status: "REVOKED",
      grantedById: userAdmin.id,
      grantedAt: daysAgo(390),
      revokedAt: daysAgo(12),
      revokedReason: "Leaver deprovisioning completed",
    },
  });
  await prisma.connectedAppAccount.create({
    data: {
      appId: appMail.id,
      employeeId: empTerminated.id,
      externalId: `scim-provisio-mail-emp-1016`,
      username: "clara.jensen",
      email: "clara.jensen@provisio.io",
      displayName: "Clara Jensen",
      status: "DEACTIVATED",
      groups: [],
    },
  });

  // 9. Orphan Accounts (Active SCIM accounts with NO linked employee!)
  await prisma.connectedAppAccount.create({
    data: {
      appId: appCrm.id,
      employeeId: null,
      externalId: "scim-crm-orphan-901",
      username: "legacy.vendor.ext",
      email: "legacy.vendor.ext@partner-crm.example",
      displayName: "Legacy External CRM Consultant",
      status: "ACTIVE",
      groups: ["crm-sales-editors", "crm-finance-export"],
    },
  });
  await prisma.connectedAppAccount.create({
    data: {
      appId: appWorkspace.id,
      employeeId: null,
      externalId: "scim-ws-orphan-902",
      username: "temp-build-runner-old",
      email: "temp-build-runner-old@provisio.io",
      displayName: "Deprecated CI Runner Account",
      status: "ACTIVE",
      groups: ["workspace-eng-repos"],
    },
  });

  // 10. Workflows & Approvals (Joiner awaiting approval, Mover in progress, Leaver failed/escalated, Completed history)
  const wfJoiner = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: "seed-joiner-emp-1013",
      type: "JOINER",
      status: "AWAITING_APPROVAL",
      employeeId: empJoiner.id,
      initiatedById: userHr.id,
      targetDepartmentId: deptEng.id,
      targetPositionId: posStaffEng.id,
      summary: "Onboarding Staff Platform Engineer Zara Siddiqui (privileged prod deploy approval required)",
      deadlineAt: daysAhead(2),
      metadata: {
        roleCode: "ROLE_STAFF_ENG",
        requestedEntitlements: ["MAIL_STANDARD", "WS_MEMBER", "WS_ENG_REPO", "WS_PROD_DEPLOY"],
      },
    },
  });

  const joinerStep2 = await prisma.workflowStep.create({
    data: {
      workflowId: wfJoiner.id,
      stepOrder: 1,
      name: "Calculate Role & Department Entitlements",
      stepType: "COMPUTE_ACCESS",
      status: "COMPLETED",
      startedAt: daysAgo(1),
      completedAt: daysAgo(1),
      result: { count: 4, requiresApproval: ["WS_PROD_DEPLOY"] },
    },
  });
  const joinerApprovalStep = await prisma.workflowStep.create({
    data: {
      workflowId: wfJoiner.id,
      stepOrder: 2,
      name: "Security Approval for Production Deploy Access",
      stepType: "APPROVAL",
      status: "AWAITING_APPROVAL",
      startedAt: daysAgo(1),
    },
  });
  await prisma.workflowStep.createMany({
    data: [
      {
        workflowId: wfJoiner.id,
        stepOrder: 3,
        name: "Provision SCIM Accounts & Groups",
        stepType: "PROVISION",
        status: "PENDING",
      },
      {
        workflowId: wfJoiner.id,
        stepOrder: 4,
        name: "Verify Desired vs Actual Access & Close",
        stepType: "VERIFY",
        status: "PENDING",
      },
    ],
  });

  await prisma.approval.create({
    data: {
      workflowId: wfJoiner.id,
      stepId: joinerApprovalStep.id,
      requesterId: userHr.id,
      subjectEmployeeId: empJoiner.id,
      requiredRole: "SECURITY_ANALYST",
      entitlementId: entByCode["WS_PROD_DEPLOY"].id,
      title: "Approve Production Deployment Approver for Zara Siddiqui",
      description:
        "Joiner onboarding requires HIGH sensitivity WS_PROD_DEPLOY entitlement in Provisio Project Workspace.",
      status: "PENDING",
      deadlineAt: daysAhead(1),
    },
  });
  void joinerStep2;

  // Mover workflow awaiting approval for sensitive transfer or cleanup
  const wfMover = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: "seed-mover-emp-1014",
      type: "MOVER",
      status: "AWAITING_APPROVAL",
      employeeId: empMover.id,
      initiatedById: userHr.id,
      targetDepartmentId: deptEng.id,
      targetPositionId: posSwe.id,
      summary: "Department transfer: Ethan Brooks (Sales & Growth -> Engineering)",
      deadlineAt: daysAhead(3),
      metadata: {
        fromDepartment: "Sales & Growth",
        toDepartment: "Engineering",
        toBeRevoked: ["CRM_DEAL_EDITOR", "CRM_READ_ONLY"],
        toBeGranted: ["WS_ENG_REPO"],
      },
    },
  });
  const moverStepApprove = await prisma.workflowStep.create({
    data: {
      workflowId: wfMover.id,
      stepOrder: 1,
      name: "Compute Mover Access Delta & Schedule Old Access Removal",
      stepType: "COMPUTE_DELTA",
      status: "COMPLETED",
      startedAt: daysAgo(1),
      completedAt: daysAgo(1),
    },
  });
  const moverStep2 = await prisma.workflowStep.create({
    data: {
      workflowId: wfMover.id,
      stepOrder: 2,
      name: "Manager Approval for Engineering Repository Access",
      stepType: "APPROVAL",
      status: "AWAITING_APPROVAL",
      startedAt: daysAgo(1),
    },
  });
  await prisma.approval.create({
    data: {
      workflowId: wfMover.id,
      stepId: moverStep2.id,
      requesterId: userHr.id,
      subjectEmployeeId: empMover.id,
      requiredRole: "MANAGER",
      entitlementId: entByCode["WS_ENG_REPO"].id,
      title: "Approve Transfer Access Delta for Ethan Brooks",
      description:
        "Grant Engineering Source Repositories and finalize removal of Sales CRM Deal Editor.",
      status: "PENDING",
      deadlineAt: daysAhead(2),
    },
  });
  void moverStepApprove;

  // Leaver workflow with partial failure (CRM deactivation failed -> workflow FAILED/ESCALATED, never COMPLETED!)
  const wfLeaver = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: "seed-leaver-emp-1015",
      type: "LEAVER",
      status: "FAILED",
      employeeId: empLeaver.id,
      initiatedById: userHr.id,
      summary: "Same-day termination deprovisioning for Vikram Rao",
      deadlineAt: daysAgo(0),
      escalatedAt: now,
      escalationReason:
        "CRM SCIM deactivation returned HTTP 503 during initial run; active CRM access remains.",
      retryCount: 1,
      errorMessage:
        "Provisio CRM account scim-provisio-crm-emp-1015 remains ACTIVE. Deprovisioning cannot complete while active access remains.",
    },
  });
  await prisma.workflowStep.createMany({
    data: [
      {
        workflowId: wfLeaver.id,
        stepOrder: 1,
        name: "Generate Same-Day Deprovisioning Checklist",
        stepType: "CHECKLIST",
        status: "COMPLETED",
        startedAt: daysAgo(1),
        completedAt: daysAgo(1),
      },
      {
        workflowId: wfLeaver.id,
        stepOrder: 2,
        name: "Deactivate Provisio Mail & Project Workspace",
        stepType: "DEPROVISION",
        status: "COMPLETED",
        startedAt: daysAgo(1),
        completedAt: daysAgo(1),
      },
      {
        workflowId: wfLeaver.id,
        stepOrder: 3,
        name: "Deactivate Provisio CRM Account",
        stepType: "DEPROVISION",
        status: "FAILED",
        retryCount: 1,
        startedAt: daysAgo(1),
        errorMessage: "Simulated upstream SCIM 503 Service Unavailable",
      },
    ],
  });

  // Historical completed workflows for Dashboard analytics
  const wfCompleted1 = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: "seed-joiner-emp-1005",
      type: "JOINER",
      status: "COMPLETED",
      employeeId: empSelf.id,
      initiatedById: userHr.id,
      summary: "Onboarding Software Engineer Rohan Kapoor",
      completedAt: daysAgo(18),
      auditEvidence: {
        verifiedAccounts: ["provisio-mail", "provisio-workspace"],
        activeGrantsCount: 3,
      },
    },
  });
  await prisma.workflowInstance.create({
    data: {
      idempotencyKey: "seed-leaver-emp-1016",
      type: "LEAVER",
      status: "COMPLETED",
      employeeId: empTerminated.id,
      initiatedById: userHr.id,
      summary: "Completed termination deprovisioning for Clara Jensen",
      completedAt: daysAgo(12),
      auditEvidence: {
        allAccountsDeactivated: true,
        remainingActiveGrants: 0,
      },
    },
  });

  // 11. Connector Run Logs
  await prisma.connectorRun.createMany({
    data: [
      {
        appId: appMail.id,
        workflowId: wfCompleted1.id,
        employeeId: empSelf.id,
        operation: "CREATE_USER",
        status: "SUCCESS",
        httpStatus: 201,
        durationMs: 42,
        requestPayload: { userName: "employee", email: "employee@provisio.io" },
        responsePayload: { id: "scim-provisio-mail-emp-1005", active: true },
        createdAt: daysAgo(18),
      },
      {
        appId: appWorkspace.id,
        workflowId: wfCompleted1.id,
        employeeId: empSelf.id,
        operation: "CREATE_USER",
        status: "SUCCESS",
        httpStatus: 201,
        durationMs: 58,
        requestPayload: { userName: "employee", groups: ["workspace-members", "workspace-eng-repos"] },
        responsePayload: { id: "scim-provisio-workspace-emp-1005", active: true },
        createdAt: daysAgo(18),
      },
      {
        appId: appMail.id,
        workflowId: wfLeaver.id,
        employeeId: empLeaver.id,
        operation: "DEACTIVATE_USER",
        status: "SUCCESS",
        httpStatus: 200,
        durationMs: 39,
        requestPayload: { externalId: "scim-provisio-mail-emp-1015", active: false },
        responsePayload: { active: false },
        createdAt: daysAgo(1),
      },
      {
        appId: appCrm.id,
        workflowId: wfLeaver.id,
        employeeId: empLeaver.id,
        operation: "DEACTIVATE_USER",
        status: "FAILED",
        httpStatus: 503,
        durationMs: 1240,
        attempt: 1,
        errorMessage: "Simulated SCIM connector timeout / 503 Service Unavailable",
        requestPayload: { externalId: "scim-provisio-crm-emp-1015", active: false },
        responsePayload: { schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "503" },
        createdAt: daysAgo(1),
      },
    ],
  });

  // 12. Access Review Campaign
  const campaign = await prisma.reviewCampaign.create({
    data: {
      name: "Q4 Privileged & Cross-Department Access Certification",
      description:
        "Quarterly manager and security analyst review of HIGH/CRITICAL entitlements and cross-department access drift.",
      status: "ACTIVE",
      createdById: userSec.id,
      dueDate: daysAhead(7),
    },
  });

  await prisma.reviewItem.createMany({
    data: [
      {
        campaignId: campaign.id,
        employeeId: empSwe4.id,
        reviewerId: userMgr.id,
        accessGrantId: trackedGrants["neha_crm_admin"],
        entitlementId: entByCode["CRM_GLOBAL_ADMIN"].id,
        decision: "PENDING",
        dueDate: daysAgo(1), // Overdue item!
      },
      {
        campaignId: campaign.id,
        employeeId: empSwe4.id,
        reviewerId: userMgr.id,
        accessGrantId: trackedGrants["neha_crm_billing"],
        entitlementId: entByCode["CRM_BILLING_EXPORT"].id,
        decision: "PENDING",
        dueDate: daysAhead(5),
      },
      {
        campaignId: campaign.id,
        employeeId: empMover.id,
        reviewerId: userMgr.id,
        accessGrantId: trackedGrants["ethan_crm_deal"],
        entitlementId: entByCode["CRM_DEAL_EDITOR"].id,
        decision: "PENDING",
        dueDate: daysAhead(5),
      },
      {
        campaignId: campaign.id,
        employeeId: empFin1.id,
        reviewerId: userHr.id,
        entitlementId: entByCode["CRM_BILLING_EXPORT"].id,
        decision: "APPROVED",
        comment: "Required for monthly revenue close.",
        decidedAt: daysAgo(2),
        dueDate: daysAhead(5),
      },
    ],
  });

  // 13. Initial Risk Findings (populated and refreshable by Python ML service)
  await prisma.riskFinding.createMany({
    data: [
      {
        employeeId: empSwe4.id,
        entitlementId: entByCode["CRM_GLOBAL_ADMIN"].id,
        accessGrantId: trackedGrants["neha_crm_admin"],
        riskScore: 94,
        mlAnomalyScore: 0.91,
        ruleScore: 95,
        severity: "CRITICAL",
        peerSupportPct: 25.0,
        reason:
          "Only 1 of 4 peers (25.0%) in Software Engineer (Engineering) hold 'CRM Global Super Admin'. Grant is outside desired role-policy baseline. IsolationForest peer-deviation score: 0.91.",
        status: "OPEN",
      },
      {
        employeeId: empSwe4.id,
        entitlementId: entByCode["CRM_BILLING_EXPORT"].id,
        accessGrantId: trackedGrants["neha_crm_billing"],
        riskScore: 83,
        mlAnomalyScore: 0.91,
        ruleScore: 78,
        severity: "HIGH",
        peerSupportPct: 25.0,
        reason:
          "Only 1 of 4 peers (25.0%) in Software Engineer (Engineering) hold 'CRM Financial & Invoice Export'. Grant expires in 5 days and is outside role baseline.",
        status: "OPEN",
      },
      {
        employeeId: empMover.id,
        entitlementId: entByCode["CRM_DEAL_EDITOR"].id,
        accessGrantId: trackedGrants["ethan_crm_deal"],
        riskScore: 68,
        mlAnomalyScore: 0.72,
        ruleScore: 65,
        severity: "MEDIUM",
        peerSupportPct: 20.0,
        reason:
          "Retained Sales CRM permission after Engineering transfer (pending revocation). Only 20.0% peer support in Engineering.",
        status: "OPEN",
      },
    ],
  });

  // 14. Audit Events
  await prisma.auditEvent.createMany({
    data: [
      {
        actorUserId: userHr.id,
        actorEmail: userHr.email,
        action: "WORKFLOW_JOINER_INITIATED",
        entityType: "WorkflowInstance",
        entityId: wfJoiner.id,
        employeeId: empJoiner.id,
        severity: "INFO",
        details: { position: "Staff Platform Engineer", department: "Engineering" },
        createdAt: daysAgo(1),
      },
      {
        actorUserId: userHr.id,
        actorEmail: userHr.email,
        action: "WORKFLOW_LEAVER_ESCALATED",
        entityType: "WorkflowInstance",
        entityId: wfLeaver.id,
        employeeId: empLeaver.id,
        severity: "CRITICAL",
        details: {
          reason: "Provisio CRM SCIM deactivation failed (503). Active access still present.",
        },
        createdAt: daysAgo(1),
      },
      {
        actorUserId: userSec.id,
        actorEmail: userSec.email,
        action: "ACCESS_REVIEW_CAMPAIGN_LAUNCHED",
        entityType: "ReviewCampaign",
        entityId: campaign.id,
        severity: "INFO",
        details: { itemsCount: 4 },
        createdAt: daysAgo(3),
      },
      {
        actorUserId: userAdmin.id,
        actorEmail: userAdmin.email,
        action: "ORPHAN_ACCOUNTS_DETECTED",
        entityType: "ConnectedAppAccount",
        entityId: appCrm.id,
        severity: "WARNING",
        details: { orphanCount: 2, apps: ["Provisio CRM", "Provisio Project Workspace"] },
        createdAt: daysAgo(2),
      },
    ],
  });

  // 15. Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: userSec.id,
        recipientEmail: userSec.email,
        channel: "IN_APP",
        title: "Escalation: Incomplete Leaver Deprovisioning",
        message:
          "Vikram Rao offboarding failed on Provisio CRM. Active CRM access remains and requires immediate retry.",
        type: "CRITICAL",
      },
      {
        userId: userSec.id,
        recipientEmail: userSec.email,
        channel: "IN_APP",
        title: "Pending Approval: Zara Siddiqui",
        message:
          "Staff Platform Engineer onboarding requests Production Deployment Approver entitlement.",
        type: "APPROVAL",
      },
      {
        userId: userMgr.id,
        recipientEmail: userMgr.email,
        channel: "IN_APP",
        title: "Overdue Access Review Item",
        message:
          "1 item in Q4 Privileged & Cross-Department Access Certification is past due.",
        type: "WARNING",
      },
    ],
  });

  console.log("Provisio seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
