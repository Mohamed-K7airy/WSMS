import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import {
  admins,
  customers,
  workspaceTables,
  products,
  workspaceSettings,
} from "./schema";

async function seed() {
  console.log("Seeding Smart Workspace Management System (SWMS)...");

  // 1. Workspace Settings (Default Hourly Rate = 30.00 EGP per SRS examples)
  const existingSettings = await db.select().from(workspaceSettings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(workspaceSettings).values({
      workspaceName: "Smart Workspace",
      defaultHourlyRate: "30.00",
      currency: "EGP",
    });
    console.log("Created default workspace settings (30.00 EGP/hr).");
  }

  // 2. Default Admin (matching SRS Object Diagram)
  const adminEmail = "admin@swms.com";
  const existingAdmin = await db
    .select()
    .from(admins)
    .where(eq(admins.email, adminEmail))
    .limit(1);

  if (existingAdmin.length === 0) {
    const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
    await db.insert(admins).values({
      name: "Hassan Admin",
      email: adminEmail,
      passwordHash: adminPasswordHash,
    });
    console.log("Created default Admin account: admin@swms.com / Admin@123");
  }

  // 3. Demo Customers (matching SRS Object Diagram)
  const demoCustomers = [
    {
      name: "Samaan Melad",
      email: "customer@swms.com",
      phone: "01200000000",
      password: "Customer@123",
    },
    {
      name: "Mohamed Khairy",
      email: "mohamed@swms.com",
      phone: "01012345678",
      password: "Customer@123",
    },
  ];

  for (const c of demoCustomers) {
    const existing = await db
      .select()
      .from(customers)
      .where(eq(customers.email, c.email))
      .limit(1);
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash(c.password, 10);
      await db.insert(customers).values({
        name: c.name,
        email: c.email,
        phone: c.phone,
        passwordHash,
      });
      console.log(`Created Customer account: ${c.email} / ${c.password}`);
    }
  }

  // 4. Workspace Tables (T01 through T08 with unique QR codes per BR-01)
  for (let i = 1; i <= 8; i++) {
    const padded = String(i).padStart(2, "0");
    const qrCode = `QR-T${padded}`;
    await db
      .insert(workspaceTables)
      .values({
        tableNumber: i,
        qrCode,
        status: "AVAILABLE",
      })
      .onConflictDoNothing({ target: workspaceTables.tableNumber });
  }
  console.log("Ensured 8 workspace tables (QR-T01 to QR-T08).");

  // 5. Products (Arabic menu matching SRS Section 9 pricing in EGP)
  const existingProducts = await db.select().from(products).limit(1);
  if (existingProducts.length === 0) {
    await db.insert(products).values([
      {
        name: "قهوة إسبريسو / أمريكانو",
        description: "قهوة محمصة طازجة تقدم ساخنة حسب الطلب.",
        category: "مشروبات ساخنة",
        price: "25.00",
        availability: true,
      },
      {
        name: "شاي كلاسيك",
        description: "شاي أحمر مصري يقدم ساخنا مع نعناع طازج عند الطلب.",
        category: "مشروبات ساخنة",
        price: "15.00",
        availability: true,
      },
      {
        name: "آيس لاتيه",
        description: "دبل إسبريسو مع حليب بارد وثلج.",
        category: "مشروبات باردة",
        price: "45.00",
        availability: true,
      },
      {
        name: "عصير فاكهة طازج",
        description: "عصير موسمي طازج يقدم باردا.",
        category: "مشروبات باردة",
        price: "30.00",
        availability: true,
      },
      {
        name: "مياه معدنية",
        description: "زجاجة مياه معدنية باردة 600 مل.",
        category: "مشروبات باردة",
        price: "10.00",
        availability: true,
      },
      {
        name: "ساندوتش كلوب دجاج",
        description: "ساندوتش محمص بالدجاج المشوي وجبنة شيدر وخضروات طازجة.",
        category: "مأكولات",
        price: "60.00",
        availability: true,
      },
      {
        name: "كيك شوكولاتة",
        description: "قطعة كيك شوكولاتة طازجة يوميا.",
        category: "سناكس وحلويات",
        price: "20.00",
        availability: true,
      },
      {
        name: "كرواسون بالزبدة",
        description: "كرواسون فرنسي دافئ ومقرمش بالزبدة.",
        category: "سناكس وحلويات",
        price: "35.00",
        availability: true,
      },
    ]);
    console.log("Seeded 8 Arabic menu products matching SRS examples.");
  }

  console.log("SWMS database seed completed successfully.");
}

seed()
  .catch((err) => {
    console.error("Failed to seed database:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
