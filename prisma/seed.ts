import { PrismaClient, UserRole, Gender, DayOfWeek, AppointmentStatus, PaymentMethod } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Healthcare & Diagnostic Center database...');

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Roles
  const roleNames: UserRole[] = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.RECEPTIONIST,
    UserRole.DOCTOR,
    UserRole.LAB_TECHNICIAN,
    UserRole.ACCOUNTANT,
    UserRole.PATIENT,
  ];

  const roles: Record<string, string> = {};
  for (const name of roleNames) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} role` },
    });
    roles[name] = role.id;
  }

  // 2. Branches (3 branches)
  const branchData = [
    { name: 'Dhaka Central Branch', code: 'DHK-01', address: '123 Dhanmondi, Dhaka', phone: '+8801700000001' },
    { name: 'Uttara Diagnostic Branch', code: 'UTT-02', address: '45 Sector 7, Uttara, Dhaka', phone: '+8801700000002' },
    { name: 'Chattogram Medical Branch', code: 'CTG-03', address: '78 GEC Circle, Chattogram', phone: '+8801700000003' },
  ];

  const branches = [];
  for (const b of branchData) {
    const branch = await prisma.branch.upsert({
      where: { code: b.code },
      update: {},
      create: b,
    });
    branches.push(branch);
  }

  // 3. Super Admin & Admin
  await prisma.user.upsert({
    where: { email: 'superadmin@healthcare.com' },
    update: {},
    create: {
      firstName: 'System',
      lastName: 'SuperAdmin',
      email: 'superadmin@healthcare.com',
      password: passwordHash,
      roleId: roles[UserRole.SUPER_ADMIN],
      roleName: UserRole.SUPER_ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@healthcare.com' },
    update: {},
    create: {
      firstName: 'Branch',
      lastName: 'Admin',
      email: 'admin@healthcare.com',
      password: passwordHash,
      roleId: roles[UserRole.ADMIN],
      roleName: UserRole.ADMIN,
      branchId: branches[0].id,
    },
  });

  // 4. Receptionists (3)
  for (let i = 1; i <= 3; i++) {
    await prisma.user.upsert({
      where: { email: `receptionist${i}@healthcare.com` },
      update: {},
      create: {
        firstName: `Receptionist`,
        lastName: `${i}`,
        email: `receptionist${i}@healthcare.com`,
        password: passwordHash,
        roleId: roles[UserRole.RECEPTIONIST],
        roleName: UserRole.RECEPTIONIST,
        branchId: branches[(i - 1) % branches.length].id,
      },
    });
  }

  // 5. Lab Technicians (2)
  for (let i = 1; i <= 2; i++) {
    await prisma.user.upsert({
      where: { email: `labtech${i}@healthcare.com` },
      update: {},
      create: {
        firstName: `LabTech`,
        lastName: `${i}`,
        email: `labtech${i}@healthcare.com`,
        password: passwordHash,
        roleId: roles[UserRole.LAB_TECHNICIAN],
        roleName: UserRole.LAB_TECHNICIAN,
        branchId: branches[(i - 1) % branches.length].id,
      },
    });
  }

  // 6. Accountants (2)
  for (let i = 1; i <= 2; i++) {
    await prisma.user.upsert({
      where: { email: `accountant${i}@healthcare.com` },
      update: {},
      create: {
        firstName: `Accountant`,
        lastName: `${i}`,
        email: `accountant${i}@healthcare.com`,
        password: passwordHash,
        roleId: roles[UserRole.ACCOUNTANT],
        roleName: UserRole.ACCOUNTANT,
        branchId: branches[(i - 1) % branches.length].id,
      },
    });
  }

  // 7. Doctors (5) + Schedules
  const specializations = ['Cardiology', 'Neurology', 'Pathology', 'Medicine', 'Orthopedics'];
  const doctors = [];
  for (let i = 1; i <= 5; i++) {
    const email = `doctor${i}@healthcare.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        firstName: `Dr. Karim`,
        lastName: `Rahman ${i}`,
        email,
        password: passwordHash,
        roleId: roles[UserRole.DOCTOR],
        roleName: UserRole.DOCTOR,
        branchId: branches[(i - 1) % branches.length].id,
      },
    });

    const doctor = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        branchId: branches[(i - 1) % branches.length].id,
        specialization: specializations[i - 1],
        qualification: 'MBBS, FCPS',
        licenseNumber: `BMDC-${10000 + i}`,
        consultationFee: 1000 + i * 100,
        avgConsultMinutes: 15,
      },
    });
    doctors.push(doctor);

    await prisma.doctorSchedule.create({
      data: {
        doctorId: doctor.id,
        branchId: doctor.branchId,
        dayOfWeek: DayOfWeek.SUNDAY,
        startTime: '09:00',
        endTime: '17:00',
        slotDuration: 15,
      },
    });
  }

  // 8. Patients (10)
  const patients = [];
  for (let i = 1; i <= 10; i++) {
    const email = `patient${i}@healthcare.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        firstName: `Patient`,
        lastName: `Demo ${i}`,
        email,
        phone: `+88018000000${String(i).padStart(2, '0')}`,
        password: passwordHash,
        roleId: roles[UserRole.PATIENT],
        roleName: UserRole.PATIENT,
      },
    });

    const patient = await prisma.patient.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        registrationNumber: `PAT-SEED-${1000 + i}`,
        userId: user.id,
        firstName: `Patient`,
        lastName: `Demo ${i}`,
        phone: `+88018000000${String(i).padStart(2, '0')}`,
        email,
        dateOfBirth: new Date('1990-01-15'),
        gender: i % 2 === 0 ? Gender.FEMALE : Gender.MALE,
        bloodGroup: 'O+',
      },
    });
    patients.push(patient);
  }

  // 9. Diagnostic Services
  const service = await prisma.service.upsert({
    where: { code: 'CBC-001' },
    update: {},
    create: {
      name: 'Complete Blood Count (CBC)',
      code: 'CBC-001',
      category: 'Hematology',
      description: 'Standard blood panel',
      price: 500,
      estimatedCompletionMins: 60,
      branchId: branches[0].id,
    },
  });

  // 10. Sample Appointment, Invoice, Payment
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const apt = await prisma.appointment.upsert({
    where: { appointmentNumber: 'APT-SEED-001' },
    update: {},
    create: {
      appointmentNumber: 'APT-SEED-001',
      patientId: patients[0].id,
      doctorId: doctors[0].id,
      branchId: doctors[0].branchId,
      scheduledStart: tomorrow,
      scheduledEnd: new Date(tomorrow.getTime() + 15 * 60 * 1000),
      status: AppointmentStatus.CONFIRMED,
      reason: 'Routine checkup',
    },
  });

  const inv = await prisma.invoice.upsert({
    where: { invoiceNumber: 'INV-SEED-001' },
    update: {},
    create: {
      invoiceNumber: 'INV-SEED-001',
      patientId: patients[0].id,
      appointmentId: apt.id,
      branchId: doctors[0].branchId,
      subtotal: 1500,
      discountAmount: 0,
      totalAmount: 1500,
      paidAmount: 1500,
      dueAmount: 0,
      status: 'PAID',
      createdBy: roles[UserRole.RECEPTIONIST],
      items: {
        create: [
          { description: 'Doctor Consultation', quantity: 1, unitPrice: 1000, totalPrice: 1000 },
          { serviceId: service.id, description: 'CBC Test', quantity: 1, unitPrice: 500, totalPrice: 500 },
        ],
      },
    },
  });

  await prisma.payment.upsert({
    where: { idempotencyKey: 'SEED-PAY-001' },
    update: {},
    create: {
      paymentNumber: 'PAY-SEED-001',
      invoiceId: inv.id,
      amount: 1500,
      method: PaymentMethod.CASH,
      idempotencyKey: 'SEED-PAY-001',
      receivedBy: roles[UserRole.ACCOUNTANT],
    },
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

