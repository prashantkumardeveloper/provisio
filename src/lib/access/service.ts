import { prisma } from "@/lib/db";

export async function getEmployeeAccessComparison(employeeId: string) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      department: true,
      position: {
        include: {
          defaultRole: {
            include: {
              roleEntitlements: {
                include: { entitlement: { include: { app: true } } },
              },
            },
          },
        },
      },
      desiredRoles: {
        include: {
          role: {
            include: {
              roleEntitlements: {
                include: { entitlement: { include: { app: true } } },
              },
            },
          },
        },
      },
      accessGrants: {
        include: {
          entitlement: { include: { app: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      appAccounts: {
        include: { app: true },
      },
    },
  });

  if (!employee) return null;

  // Desired entitlements come from assigned EmployeeRoles (or position defaultRole if none assigned)
  const desiredMap = new Map<
    string,
    {
      entitlementId: string;
      code: string;
      name: string;
      sensitivity: string;
      appName: string;
      appSlug: string;
      roleName: string;
      requiresApproval: boolean;
    }
  >();

  if (employee.desiredRoles.length > 0) {
    for (const er of employee.desiredRoles) {
      for (const re of er.role.roleEntitlements) {
        desiredMap.set(re.entitlementId, {
          entitlementId: re.entitlementId,
          code: re.entitlement.code,
          name: re.entitlement.name,
          sensitivity: re.entitlement.sensitivity,
          appName: re.entitlement.app.name,
          appSlug: re.entitlement.app.slug,
          roleName: er.role.name,
          requiresApproval: re.entitlement.requiresApproval,
        });
      }
    }
  } else if (employee.position.defaultRole) {
    for (const re of employee.position.defaultRole.roleEntitlements) {
      desiredMap.set(re.entitlementId, {
        entitlementId: re.entitlementId,
        code: re.entitlement.code,
        name: re.entitlement.name,
        sensitivity: re.entitlement.sensitivity,
        appName: re.entitlement.app.name,
        appSlug: re.entitlement.app.slug,
        roleName: employee.position.defaultRole.name,
        requiresApproval: re.entitlement.requiresApproval,
      });
    }
  }

  const activeGrants = employee.accessGrants.filter(
    (g) => g.status === "ACTIVE" || g.status === "PENDING_REVOCATION"
  );
  const actualMap = new Map(activeGrants.map((g) => [g.entitlementId, g]));

  const desiredList = Array.from(desiredMap.values());
  const matched = activeGrants.filter((g) => desiredMap.has(g.entitlementId));
  const missing = desiredList.filter((d) => !actualMap.has(d.entitlementId));
  const excess = activeGrants.filter(
    (g) => g.status === "ACTIVE" && !desiredMap.has(g.entitlementId)
  );
  const pendingRevocation = activeGrants.filter(
    (g) => g.status === "PENDING_REVOCATION"
  );

  const now = new Date();
  const in14Days = new Date(now.getTime() + 14 * 86400_000);
  const expiringSoon = activeGrants.filter(
    (g) => g.expiresAt && g.expiresAt <= in14Days && g.expiresAt >= now
  );

  return {
    employee: {
      id: employee.id,
      employeeCode: employee.employeeCode,
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      status: employee.status,
      department: employee.department.name,
      position: employee.position.title,
    },
    desired: desiredList,
    actual: activeGrants,
    history: employee.accessGrants,
    appAccounts: employee.appAccounts,
    summary: {
      desiredCount: desiredList.length,
      actualCount: activeGrants.length,
      matchedCount: matched.length,
      missingCount: missing.length,
      excessCount: excess.length,
      pendingRevocationCount: pendingRevocation.length,
      expiringSoonCount: expiringSoon.length,
    },
    missing,
    excess,
    pendingRevocation,
    expiringSoon,
  };
}

export async function detectOrphanAccounts() {
  const accounts = await prisma.connectedAppAccount.findMany({
    where: {
      status: "ACTIVE",
      OR: [
        { employeeId: null },
        { employee: { status: "TERMINATED" } },
      ],
    },
    include: {
      app: true,
      employee: {
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return accounts.map((acc) => ({
    ...acc,
    orphanReason: !acc.employeeId
      ? "No linked HR employee identity"
      : "Linked employee is TERMINATED while SCIM account remains ACTIVE",
  }));
}
