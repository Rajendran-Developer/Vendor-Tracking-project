/**
 * Development / demo seed data. Clearly not production data — every record
 * below is fictional and exists only to populate a working local instance.
 */
import "dotenv/config";
import { PrismaClient, Role, VendorStatus, PurchaseRequestStatus, PurchaseOrderStatus, InvoiceStatus, MatchStatus, AssetStatus, ContractStatus, ContractType } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);

async function main() {
  console.log("Seeding demo data...");

  const passwordHash = await bcrypt.hash("Passw0rd!23", 12);

  const itDept = await prisma.department.upsert({
    where: { code: "IT" }, update: {},
    create: { name: "IT Department", code: "IT" },
  });
  const adminDept = await prisma.department.upsert({
    where: { code: "ADMIN" }, update: {},
    create: { name: "Administration", code: "ADMIN" },
  });
  const financeDept = await prisma.department.upsert({
    where: { code: "FIN" }, update: {},
    create: { name: "Finance", code: "FIN" },
  });

  const users: { email: string; name: string; role: Role; departmentId: string }[] = [
    { email: "superadmin@vendortrack.local", name: "Sudheer (Super Admin)", role: Role.SUPER_ADMIN, departmentId: itDept.id },
    { email: "itadmin@vendortrack.local", name: "IT Admin", role: Role.IT_ADMIN, departmentId: itDept.id },
    { email: "ituser@vendortrack.local", name: "IT User", role: Role.IT_USER, departmentId: itDept.id },
    { email: "requester@vendortrack.local", name: "Department Requester", role: Role.REQUESTER, departmentId: adminDept.id },
    { email: "approver@vendortrack.local", name: "IT Manager (Approver)", role: Role.APPROVER, departmentId: itDept.id },
    { email: "purchase@vendortrack.local", name: "Purchase Officer", role: Role.PURCHASE, departmentId: adminDept.id },
    { email: "finance@vendortrack.local", name: "Finance Officer", role: Role.FINANCE, departmentId: financeDept.id },
    { email: "auditor@vendortrack.local", name: "Internal Auditor", role: Role.AUDITOR, departmentId: financeDept.id },
  ];

  const userRecords = [];
  for (const u of users) {
    userRecords.push(
      await prisma.user.upsert({
        where: { email: u.email },
        update: {},
        create: { ...u, passwordHash, active: true },
      })
    );
  }
  const [, itAdmin] = userRecords;

  const categoryNames = [
    "Networking", "Servers", "Storage", "CCTV", "Computers", "Printers",
    "Software", "Cloud", "Internet", "AMC", "Security", "UPS", "Electrical", "Accessories",
  ];
  const categories: Record<string, string> = {};
  for (const name of categoryNames) {
    const c = await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
    categories[name] = c.id;
  }

  const vendorSeed = [
    { code: "VEN-0001", name: "Cisco Systems India Pvt Ltd", category: "Networking", gstin: "29AABCC1234A1Z5", state: "Karnataka" },
    { code: "VEN-0002", name: "Dell India Pvt Ltd", category: "Computers", gstin: "27AAACD5678B1Z2", state: "Maharashtra" },
    { code: "VEN-0003", name: "HPE India Sales Pvt Ltd", category: "Servers", gstin: "29AABCH4321C1Z8", state: "Karnataka" },
    { code: "VEN-0004", name: "Fortinet Technologies", category: "Security", gstin: "27AAACF9876D1Z1", state: "Maharashtra" },
    { code: "VEN-0005", name: "Netmagic Solutions", category: "Cloud", gstin: "27AABCN1122E1Z9", state: "Maharashtra" },
    { code: "VEN-0006", name: "Sify Technologies", category: "Internet", gstin: "33AABCS3344F1Z6", state: "Tamil Nadu" },
    { code: "VEN-0007", name: "Zebra Technologies", category: "Accessories", gstin: "29AABCZ5566G1Z3", state: "Karnataka" },
    { code: "VEN-0008", name: "Reliance Jio Infocomm", category: "Internet", gstin: "27AAACR7788H1Z0", state: "Maharashtra" },
    { code: "VEN-0009", name: "Zoho Corporation", category: "Software", gstin: "33AABCZ9900I1Z7", state: "Tamil Nadu" },
    { code: "VEN-0010", name: "Omega Computers", category: "Printers", gstin: "29AABCO1357J1Z4", state: "Karnataka" },
  ];

  const vendors = [];
  for (const v of vendorSeed) {
    const vendor = await prisma.vendor.upsert({
      where: { vendorCode: v.code },
      update: {},
      create: {
        vendorCode: v.code,
        companyName: v.name,
        legalName: v.name,
        categoryId: categories[v.category],
        email: `accounts@${v.name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12)}.com`,
        phone: "+91 80 4000 1000",
        city: v.state === "Karnataka" ? "Bengaluru" : v.state === "Maharashtra" ? "Mumbai" : "Chennai",
        state: v.state,
        gstin: v.gstin,
        pan: v.gstin.slice(2, 12),
        paymentTerms: "Net 30",
        status: VendorStatus.ACTIVE,
        ratingAvg: 3.5 + Math.random() * 1.5,
        createdById: itAdmin.id,
      },
    });
    vendors.push(vendor);

    await prisma.vendorContact.upsert({
      where: { id: `${vendor.id}-primary` }, update: {},
      create: { id: `${vendor.id}-primary`, vendorId: vendor.id, name: "Accounts Team", designation: "Account Manager", email: vendor.email!, phone: vendor.phone!, isPrimary: true },
    }).catch(() => {});

    // One vendor document expiring soon to populate dashboard attention.
    const doc = await prisma.document.create({
      data: {
        entityType: "VENDOR",
        entityId: vendor.id,
        fileName: "GST_Certificate.pdf",
        storageKey: `vendor/${vendor.id}/seed-gst-cert.pdf`,
        mimeType: "application/pdf",
        sizeBytes: 102400,
        uploadedById: itAdmin.id,
        expiryDate: daysFromNow(10 + Math.floor(Math.random() * 60)),
        vendorIdRef: vendor.id,
      },
    });
    await prisma.vendorDocument.create({
      data: { vendorId: vendor.id, documentId: doc.id, docType: "GST_CERTIFICATE", expiryDate: doc.expiryDate, status: "ACTIVE" },
    });
  }

  // Reserve the numbers already used by seeded records so nextNumber() never
  // collides with them once real users start creating records through the app.
  const currentYear = new Date().getFullYear();
  await prisma.numberSequence.upsert({
    where: { key: "VEN" }, update: { lastValue: vendorSeed.length },
    create: { key: "VEN", prefix: "VEN", lastValue: vendorSeed.length },
  });
  for (const key of ["PR", "QT", "PO", "GRN", "INV", "AMC", "CON"]) {
    await prisma.numberSequence.upsert({
      where: { key: `${key}-${currentYear}` }, update: { lastValue: 10 },
      create: { key: `${key}-${currentYear}`, prefix: key, year: currentYear, lastValue: 10 },
    });
  }

  // --- Purchase Requests, Quotations, POs, GRNs, Invoices, Payments -------
  const poStatuses = [
    PurchaseOrderStatus.APPROVED, PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIALLY_DELIVERED,
    PurchaseOrderStatus.FULLY_DELIVERED, PurchaseOrderStatus.FULLY_DELIVERED, PurchaseOrderStatus.CLOSED,
    PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.SUBMITTED, PurchaseOrderStatus.APPROVED, PurchaseOrderStatus.SENT,
  ];

  for (let i = 0; i < 10; i++) {
    const vendor = vendors[i % vendors.length];
    const pr = await prisma.purchaseRequest.create({
      data: {
        prNumber: `PR-IT-2026-${String(i + 1).padStart(4, "0")}`,
        requestedById: userRecords[3].id,
        departmentId: itDept.id,
        priority: (["LOW", "MEDIUM", "HIGH", "URGENT"] as const)[i % 4],
        purpose: `Procurement of IT equipment/services from ${vendor.companyName}`,
        requiredDate: daysFromNow(14),
        budget: 50000 + i * 25000,
        status: PurchaseRequestStatus.APPROVED,
        items: {
          create: [
            { itemName: `${vendor.companyName.split(" ")[0]} Equipment`, quantity: 5, uom: "Nos", estimatedPrice: 20000, categoryId: vendor.categoryId },
          ],
        },
      },
    });

    const quotation = await prisma.quotation.create({
      data: {
        quotationNumber: `QT-IT-2026-${String(i + 1).padStart(4, "0")}`,
        purchaseRequestId: pr.id,
        vendorId: vendor.id,
        quotationDate: daysAgo(30),
        validUntil: daysFromNow(30),
        deliveryTimeDays: 7,
        warrantyText: "3 years onsite",
        paymentTerms: "Net 30",
        subtotal: 100000,
        taxAmount: 18000,
        totalAmount: 118000,
        status: "SELECTED",
        isRecommended: true,
        selectionJustification: "Best balance of price, warranty and delivery time.",
        items: {
          create: [{ itemName: `${vendor.companyName.split(" ")[0]} Equipment`, quantity: 5, unitPrice: 20000, taxPercent: 18, total: 118000 }],
        },
      },
    });

    const poStatus = poStatuses[i];
    const po = await prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-2026-${String(48 - i).padStart(4, "0")}`,
        vendorId: vendor.id,
        purchaseRequestId: pr.id,
        quotationId: quotation.id,
        departmentId: itDept.id,
        poDate: daysAgo(20 - i),
        expectedDelivery: daysFromNow(10),
        paymentTerms: "Net 30",
        warrantyText: "3 years onsite",
        subtotal: 100000,
        taxAmount: 18000,
        totalAmount: 118000,
        status: poStatus,
        createdById: itAdmin.id,
        items: {
          create: [{ itemName: `${vendor.companyName.split(" ")[0]} Equipment`, quantity: 5, unitPrice: 20000, taxPercent: 18, total: 118000 }],
        },
      },
      include: { items: true },
    });

    if (([PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIALLY_DELIVERED, PurchaseOrderStatus.FULLY_DELIVERED, PurchaseOrderStatus.CLOSED] as PurchaseOrderStatus[]).includes(poStatus)) {
      const receivedQty = poStatus === PurchaseOrderStatus.PARTIALLY_DELIVERED ? 3 : 5;
      await prisma.goodsReceipt.create({
        data: {
          grnNumber: `GRN-IT-2026-${String(i + 1).padStart(4, "0")}`,
          purchaseOrderId: po.id,
          receivedById: itAdmin.id,
          receivedDate: daysAgo(5),
          items: { create: [{ purchaseOrderItemId: po.items[0].id, receivedQuantity: receivedQty, condition: "GOOD" }] },
        },
      });
    }

    if (i < 8) {
      const invStatuses = [
        InvoiceStatus.PAID, InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.APPROVED,
        InvoiceStatus.PENDING_APPROVAL, InvoiceStatus.UNDER_VERIFICATION, InvoiceStatus.MISMATCH, InvoiceStatus.PAYMENT_PROCESSING,
      ];
      const status = invStatuses[i];
      const overdue = status === InvoiceStatus.PAYMENT_PROCESSING;
      const invoice = await prisma.invoice.create({
        data: {
          invoiceId: `INV-IT-2026-${String(i + 1).padStart(4, "0")}`,
          invoiceNumber: `${vendor.vendorCode}-${1000 + i}`,
          vendorId: vendor.id,
          purchaseOrderId: po.id,
          invoiceDate: daysAgo(overdue ? 45 : 15),
          dueDate: overdue ? daysAgo(12) : daysFromNow(15),
          subtotal: 100000,
          cgst: 9000,
          sgst: 9000,
          totalAmount: 118000,
          status,
          matchStatus: status === InvoiceStatus.MISMATCH ? MatchStatus.MISMATCH : MatchStatus.MATCHED,
          createdById: itAdmin.id,
          items: { create: [{ purchaseOrderItemId: po.items[0].id, itemName: po.items[0].itemName, quantity: 5, unitPrice: 20000, taxPercent: 18, total: 118000 }] },
        },
      });

      if (status === InvoiceStatus.PAID || status === InvoiceStatus.PARTIALLY_PAID) {
        const paidAmount = status === InvoiceStatus.PAID ? 118000 : 60000;
        const payment = await prisma.payment.create({
          data: {
            paymentNumber: `PAY-2026-${String(80 + i).padStart(4, "0")}`,
            vendorId: vendor.id,
            amount: paidAmount,
            paymentDate: daysAgo(3),
            method: "BANK_TRANSFER",
            bankName: "HDFC Bank",
            referenceNo: `UTR${100000 + i}`,
            createdById: userRecords[6].id,
          },
        });
        await prisma.paymentAllocation.create({
          data: { paymentId: payment.id, invoiceId: invoice.id, amount: paidAmount },
        });
      }
    }

    // Asset registered against fully delivered / closed POs.
    if (([PurchaseOrderStatus.FULLY_DELIVERED, PurchaseOrderStatus.CLOSED] as PurchaseOrderStatus[]).includes(poStatus)) {
      const warrantyEnd = i % 3 === 0 ? daysFromNow(45) : daysFromNow(400);
      await prisma.asset.create({
        data: {
          assetTag: `AST-IT-${String(i + 1).padStart(4, "0")}`,
          assetType: po.items[0].itemName,
          brand: vendor.companyName.split(" ")[0],
          serialNumber: `SN-${vendor.vendorCode}-${1000 + i}`,
          purchaseOrderId: po.id,
          vendorId: vendor.id,
          purchaseDate: daysAgo(5),
          purchaseCost: 118000,
          departmentId: itDept.id,
          location: "Server Room",
          status: AssetStatus.IN_STOCK,
          warrantyStart: daysAgo(5),
          warrantyEnd,
          warrantyProvider: vendor.companyName,
        },
      });
    }
  }

  // --- AMC contracts (some expiring soon) ---------------------------------
  for (let i = 0; i < 5; i++) {
    const vendor = vendors[i];
    await prisma.amcContract.create({
      data: {
        amcNumber: `AMC-IT-2026-${String(i + 1).padStart(4, "0")}`,
        vendorId: vendor.id,
        serviceDescription: `Annual maintenance for ${vendor.companyName} equipment`,
        startDate: daysAgo(300),
        endDate: i === 0 ? daysFromNow(20) : daysFromNow(200 + i * 30),
        annualValue: 65882.75 + i * 5000,
        sla: "Next business day onsite",
        contactPerson: "Support Desk",
        status: ContractStatus.ACTIVE,
      },
    });
  }

  // --- Contracts (internet, software, support) ----------------------------
  const contractTypes: ContractType[] = [ContractType.INTERNET, ContractType.SOFTWARE_LICENSE, ContractType.SUPPORT, ContractType.SUBSCRIPTION, ContractType.VENDOR_AGREEMENT];
  for (let i = 0; i < 5; i++) {
    const vendor = vendors[(i + 3) % vendors.length];
    await prisma.contract.create({
      data: {
        contractNumber: `CON-IT-2026-${String(i + 1).padStart(4, "0")}`,
        vendorId: vendor.id,
        contractType: contractTypes[i],
        title: `${contractTypes[i].replace(/_/g, " ")} - ${vendor.companyName}`,
        startDate: daysAgo(180),
        endDate: i === 1 ? daysFromNow(25) : daysFromNow(150 + i * 40),
        cost: 20661 + i * 10000,
        paymentFrequency: "YEARLY",
        status: ContractStatus.ACTIVE,
      },
    });
  }

  // --- Tax rules ------------------------------------------------------------
  await prisma.taxRule.upsert({
    where: { name: "GST 18% Intra-state" }, update: {},
    create: { name: "GST 18% Intra-state", cgstPercent: 9, sgstPercent: 9, igstPercent: 0 },
  });
  await prisma.taxRule.upsert({
    where: { name: "GST 18% Inter-state" }, update: {},
    create: { name: "GST 18% Inter-state", cgstPercent: 0, sgstPercent: 0, igstPercent: 18 },
  });

  // --- Approval workflow: PO amount-tiered approval chain ------------------
  const existingWorkflow = await prisma.approvalWorkflow.findFirst({ where: { entityType: "PURCHASE_ORDER" } });
  if (!existingWorkflow) {
    await prisma.approvalWorkflow.create({
      data: {
        name: "Standard PO Approval",
        entityType: "PURCHASE_ORDER",
        minAmount: 0,
        maxAmount: 25000,
        steps: { create: [{ sequence: 1, approverRole: Role.APPROVER, label: "IT Manager" }] },
      },
    });
    await prisma.approvalWorkflow.create({
      data: {
        name: "Mid-value PO Approval",
        entityType: "PURCHASE_ORDER",
        minAmount: 25001,
        maxAmount: 100000,
        steps: {
          create: [
            { sequence: 1, approverRole: Role.APPROVER, label: "IT Manager" },
            { sequence: 2, approverRole: Role.IT_ADMIN, label: "Head of Department" },
          ],
        },
      },
    });
    await prisma.approvalWorkflow.create({
      data: {
        name: "High-value PO Approval",
        entityType: "PURCHASE_ORDER",
        minAmount: 100001,
        maxAmount: null,
        steps: {
          create: [
            { sequence: 1, approverRole: Role.APPROVER, label: "IT Manager" },
            { sequence: 2, approverRole: Role.IT_ADMIN, label: "Head of Department" },
            { sequence: 3, approverRole: Role.FINANCE, label: "Finance" },
          ],
        },
      },
    });
  }

  console.log("Seed complete.");
  console.log("Demo login (any user): <email> / Passw0rd!23");
  users.forEach((u) => console.log(`  - ${u.email} (${u.role})`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
