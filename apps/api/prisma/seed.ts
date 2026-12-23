import bcrypt from "bcryptjs";
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "../src/generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const departments = ["General Medicine", "Paediatrics", "Gynaecology", "Orthopaedics"];
  for (const name of departments) {
    await prisma.department.upsert({ where: { name }, update: {}, create: { name } });
  }

  const labTests = [
    ["CBC", "Complete Blood Count", null, null, null, "See report components"],
    ["FBS", "Fasting Blood Sugar", "mg/dL", 70, 99, null],
    ["HBA1C", "HbA1c", "%", null, 5.6, null],
    ["CREAT", "Serum Creatinine", "mg/dL", 0.6, 1.3, null],
  ] as const;
  for (const [code, name, unit, referenceLow, referenceHigh, referenceText] of labTests) {
    await prisma.labTest.upsert({
      where: { code },
      update: {},
      create: { code, name, unit, referenceLow, referenceHigh, referenceText },
    });
  }

  const medicines = [
    ["Paracetamol", "500 mg", "Tablet"],
    ["Amoxicillin", "500 mg", "Capsule"],
    ["Cetirizine", "10 mg", "Tablet"],
    ["Omeprazole", "20 mg", "Capsule"],
  ] as const;
  for (const [name, strength, form] of medicines) {
    await prisma.medicine.upsert({
      where: { name_strength_form: { name, strength, form } },
      update: {},
      create: { name, strength, form },
    });
  }

  const username = process.env.SEED_ADMIN_USERNAME;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!username || !password || password === "change-this-password") {
    throw new Error("Set SEED_ADMIN_USERNAME and a strong SEED_ADMIN_PASSWORD before seeding.");
  }

  await prisma.user.upsert({
    where: { username },
    update: {},
    create: {
      username,
      passwordHash: await bcrypt.hash(password, 12),
      displayName: process.env.SEED_ADMIN_NAME ?? "Hospital Administrator",
      role: Role.ADMIN,
    },
  });

  // Local testing only. The Mac setup script generates these passwords into
  // apps/api/.env. Disable/change demo staff before using real patient data.
  if (process.env.SEED_DEMO_STAFF === "true") {
    const demoStaff = [
      ["reception", "Reception Staff", Role.RECEPTION, process.env.SEED_RECEPTION_PASSWORD],
      ["doctor", "Dr. Asha Rao", Role.DOCTOR, process.env.SEED_DOCTOR_PASSWORD],
      ["lab", "Lab Technician", Role.LAB, process.env.SEED_LAB_PASSWORD],
      ["pharmacy", "Pharmacy Staff", Role.PHARMACY, process.env.SEED_PHARMACY_PASSWORD],
      ["management", "Hospital Management", Role.MANAGEMENT, process.env.SEED_MANAGEMENT_PASSWORD],
    ] as const;

    for (const [demoUsername, displayName, role, demoPassword] of demoStaff) {
      if (!demoPassword) throw new Error(`Missing demo password for ${demoUsername}`);
      const passwordHash = await bcrypt.hash(demoPassword, 12);
      await prisma.user.upsert({
        where: { username: demoUsername },
        update: { displayName, role, passwordHash, isActive: true },
        create: { username: demoUsername, displayName, role, passwordHash },
      });
    }
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
