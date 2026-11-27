/**
 * AeroPilot AI — demo dataset.
 *
 * Everything here is FICTIONAL: invented airports, aircraft, flights, names,
 * seats and contact details. It does not represent real airline operations.
 *
 * Run with: npm run db:seed (this wipes and rebuilds the demo dataset)
 */
import "dotenv/config";
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { addMinutes, format } from "date-fns";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/* -------------------------------- airports ------------------------------- */

const AIRPORTS = [
  { code: "BLR", name: "Kempegowda International Airport", city: "Bengaluru", lat: 13.1986, lng: 77.7066, terminals: ["Terminal 1", "Terminal 2"] },
  { code: "DEL", name: "Indira Gandhi International Airport", city: "Delhi", lat: 28.5562, lng: 77.1, terminals: ["Terminal 2", "Terminal 3"] },
  { code: "BOM", name: "Chhatrapati Shivaji Maharaj International Airport", city: "Mumbai", lat: 19.0896, lng: 72.8656, terminals: ["Terminal 1", "Terminal 2"] },
  { code: "HYD", name: "Rajiv Gandhi International Airport", city: "Hyderabad", lat: 17.2403, lng: 78.4294, terminals: ["Main Terminal"] },
  { code: "MAA", name: "Chennai International Airport", city: "Chennai", lat: 12.9941, lng: 80.1709, terminals: ["Terminal 1", "Terminal 4"] },
  { code: "CCU", name: "Netaji Subhas Chandra Bose International Airport", city: "Kolkata", lat: 22.6547, lng: 88.4467, terminals: ["Terminal 2"] },
] as const;

const GATE_LETTERS = ["A", "B", "C"];

/* -------------------------------- aircraft ------------------------------- */

const AIRCRAFT = [
  { registration: "VT-APX", model: "A320neo", manufacturer: "Airbus", capacity: 186, status: "AVAILABLE", base: "BLR" },
  { registration: "VT-APY", model: "A320neo", manufacturer: "Airbus", capacity: 186, status: "AVAILABLE", base: "DEL" },
  { registration: "VT-APZ", model: "A321neo", manufacturer: "Airbus", capacity: 232, status: "IN_SERVICE", base: "BOM" },
  { registration: "VT-BQA", model: "A321neo", manufacturer: "Airbus", capacity: 232, status: "AVAILABLE", base: "DEL" },
  { registration: "VT-BQB", model: "737 MAX 8", manufacturer: "Boeing", capacity: 189, status: "MAINTENANCE", base: "HYD" },
  { registration: "VT-BQC", model: "ATR 72-600", manufacturer: "ATR", capacity: 72, status: "AVAILABLE", base: "MAA" },
] as const;

/* --------------------------------- flights -------------------------------- */

type SeedStatus = "SCHEDULED" | "BOARDING" | "DEPARTED" | "IN_AIR" | "LANDED" | "DELAYED" | "CANCELLED";

interface FlightSeed {
  number: string;
  dep: string;
  arr: string;
  offset: number;
  duration: number;
  status: SeedStatus;
  delay?: number;
  load: number;
  remarks?: string;
  airline?: string;
}

const FLIGHTS: FlightSeed[] = [
  { number: "AI-201", dep: "BLR", arr: "DEL", offset: -480, duration: 165, status: "LANDED", load: 91 },
  { number: "AI-202", dep: "DEL", arr: "BLR", offset: -420, duration: 170, status: "LANDED", load: 88 },
  { number: "AI-203", dep: "BOM", arr: "DEL", offset: -360, duration: 140, status: "LANDED", load: 84 },
  { number: "AI-204", dep: "DEL", arr: "BOM", offset: -300, duration: 135, status: "LANDED", load: 93, delay: 12, remarks: "Late inbound aircraft" },
  { number: "AI-205", dep: "BLR", arr: "BOM", offset: -240, duration: 105, status: "LANDED", load: 79 },
  { number: "AI-206", dep: "BOM", arr: "BLR", offset: -180, duration: 100, status: "IN_AIR", load: 86 },
  { number: "AI-207", dep: "HYD", arr: "DEL", offset: -135, duration: 135, status: "IN_AIR", load: 72, delay: 18, remarks: "ATC departure slot" },
  { number: "AI-208", dep: "DEL", arr: "HYD", offset: -100, duration: 140, status: "IN_AIR", load: 81 },
  { number: "AI-209", dep: "MAA", arr: "BLR", offset: -60, duration: 60, status: "DEPARTED", load: 68, airline: "AeroPilot Regional" },
  { number: "AI-210", dep: "BLR", arr: "MAA", offset: -45, duration: 55, status: "DEPARTED", load: 74, airline: "AeroPilot Regional" },
  { number: "AI-211", dep: "CCU", arr: "DEL", offset: -30, duration: 150, status: "DEPARTED", load: 77 },
  { number: "AI-212", dep: "DEL", arr: "CCU", offset: -20, duration: 155, status: "BOARDING", load: 82 },
  { number: "AI-213", dep: "BOM", arr: "HYD", offset: 20, duration: 90, status: "BOARDING", load: 69 },
  { number: "AI-214", dep: "HYD", arr: "BOM", offset: 45, duration: 95, status: "SCHEDULED", load: 63 },
  { number: "AI-215", dep: "BLR", arr: "HYD", offset: 75, duration: 75, status: "DELAYED", delay: 45, load: 71, remarks: "Crew rotation delay" },
  { number: "AI-216", dep: "HYD", arr: "BLR", offset: 110, duration: 80, status: "SCHEDULED", load: 58, airline: "AeroPilot Regional" },
  { number: "AI-217", dep: "MAA", arr: "DEL", offset: 140, duration: 165, status: "DELAYED", delay: 75, load: 90, remarks: "Weather at Delhi — convective activity" },
  { number: "AI-218", dep: "DEL", arr: "MAA", offset: 175, duration: 170, status: "SCHEDULED", load: 66 },
  { number: "AI-219", dep: "CCU", arr: "BOM", offset: 210, duration: 165, status: "SCHEDULED", load: 73 },
  { number: "AI-220", dep: "BOM", arr: "CCU", offset: 245, duration: 170, status: "DELAYED", delay: 120, load: 85, remarks: "Aircraft swap required after engineering inspection" },
  { number: "AI-221", dep: "BLR", arr: "CCU", offset: 280, duration: 145, status: "SCHEDULED", load: 61 },
  { number: "AI-222", dep: "CCU", arr: "BLR", offset: 315, duration: 150, status: "CANCELLED", load: 54, remarks: "Cancelled — insufficient crew coverage" },
  { number: "AI-223", dep: "MAA", arr: "BOM", offset: 350, duration: 115, status: "SCHEDULED", load: 68 },
  { number: "AI-224", dep: "BOM", arr: "MAA", offset: 390, duration: 120, status: "SCHEDULED", load: 57 },
  { number: "AI-225", dep: "HYD", arr: "MAA", offset: 430, duration: 85, status: "SCHEDULED", load: 49, airline: "AeroPilot Regional" },
  { number: "AI-226", dep: "MAA", arr: "HYD", offset: 470, duration: 90, status: "CANCELLED", load: 44, remarks: "Cancelled — destination airport runway closure" },
  { number: "AI-227", dep: "CCU", arr: "HYD", offset: 510, duration: 120, status: "SCHEDULED", load: 52 },
  { number: "AI-228", dep: "HYD", arr: "CCU", offset: 555, duration: 125, status: "SCHEDULED", load: 47 },
];

/* --------------------------------- names --------------------------------- */

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Arjun", "Reyansh", "Krishna", "Ishaan", "Rohan", "Kabir", "Dev",
  "Ananya", "Diya", "Aadhya", "Saanvi", "Meera", "Priya", "Nisha", "Riya", "Sneha", "Tara",
  "Rahul", "Vikram", "Siddharth", "Karan", "Manish", "Nikhil", "Pranav", "Sameer", "Tanvi", "Isha",
  "Kavya", "Lakshmi", "Neha", "Pooja", "Rachana", "Shruti", "Vidya", "Yash", "Zara", "Farhan",
];

const LAST_NAMES = [
  "Sharma", "Menon", "Iyer", "Nair", "Reddy", "Rao", "Patel", "Desai", "Kulkarni", "Joshi",
  "Gupta", "Mehta", "Chopra", "Malhotra", "Bhatia", "Kaur", "Singh", "Verma", "Yadav", "Pillai",
  "Krishnan", "Subramanian", "Bose", "Chatterjee", "Banerjee", "Das", "Mukherjee", "Shetty", "Hegde", "Kamath",
  "Ahuja", "Saxena", "Trivedi", "Mishra", "Pandey", "Dutta", "Ghosh", "Roy", "Sen", "Kapoor",
];

const SEAT_LETTERS = ["A", "B", "C", "D", "E", "F"];

function reference(prefix: string, index: number): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = index + 104729;
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[value % alphabet.length];
    value = Math.floor(value / alphabet.length) + 17;
  }
  return `${prefix}${out}`;
}

function scheduledAt(offsetMinutes: number): Date {
  const base = new Date();
  base.setSeconds(0, 0);
  const target = addMinutes(base, offsetMinutes);
  target.setMinutes(Math.round(target.getMinutes() / 5) * 5);
  return target;
}

async function main() {
  console.log("→ Resetting AeroPilot AI demo data…");

  await prisma.pendingAction.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.chatConversation.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.checkIn.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.passenger.deleteMany();
  await prisma.flight.deleteMany();
  await prisma.gate.deleteMany();
  await prisma.terminal.deleteMany();
  await prisma.aircraft.deleteMany();
  await prisma.airport.deleteMany();
  await prisma.user.deleteMany();

  /* ------------------------------- users ------------------------------- */
  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: "admin@aeropilot.ai",
        name: "Aarav Menon",
        role: "ADMIN",
        passwordHash: hashPassword("Admin@123"),
      },
    }),
    prisma.user.create({
      data: {
        email: "ops@aeropilot.ai",
        name: "Priya Sharma",
        role: "OPS",
        passwordHash: hashPassword("Ops@123"),
      },
    }),
    prisma.user.create({
      data: {
        email: "dispatch@aeropilot.ai",
        name: "Rohan Nair",
        role: "OPS",
        passwordHash: hashPassword("Dispatch@123"),
      },
    }),
  ]);

  /* ------------------------------ airports ----------------------------- */
  const airportByCode = new Map<string, { id: string; code: string; city: string }>();
  const gatesByAirport = new Map<string, { id: string; code: string; terminalName: string; terminalId: string }[]>();

  for (const airport of AIRPORTS) {
    const created = await prisma.airport.create({
      data: {
        code: airport.code,
        name: airport.name,
        city: airport.city,
        country: "India",
        timezone: "Asia/Kolkata",
        lat: airport.lat,
        lng: airport.lng,
      },
    });
    airportByCode.set(created.code, { id: created.id, code: created.code, city: created.city });

    const gates: { id: string; code: string; terminalName: string; terminalId: string }[] = [];
    for (let t = 0; t < airport.terminals.length; t += 1) {
      const terminal = await prisma.terminal.create({
        data: { airportId: created.id, name: airport.terminals[t] },
      });
      const letter = GATE_LETTERS[t % GATE_LETTERS.length];
      for (let g = 1; g <= 5; g += 1) {
        const gate = await prisma.gate.create({
          data: {
            terminalId: terminal.id,
            code: `${letter}${g + t * 5}`,
            status: g === 5 && t === 0 ? "MAINTENANCE" : "AVAILABLE",
          },
        });
        gates.push({ id: gate.id, code: gate.code, terminalName: terminal.name, terminalId: terminal.id });
      }
    }
    gatesByAirport.set(created.code, gates);
  }
  console.log(`  ✓ ${AIRPORTS.length} airports, ${(await prisma.gate.count())} gates`);

  /* ------------------------------ aircraft ----------------------------- */
  const aircraftRecords = [];
  for (const a of AIRCRAFT) {
    const base = airportByCode.get(a.base)!;
    const record = await prisma.aircraft.create({
      data: {
        registration: a.registration,
        model: a.model,
        manufacturer: a.manufacturer,
        capacity: a.capacity,
        status: a.status,
        baseAirportId: base.id,
        lastMaintenance: addMinutes(new Date(), -60 * 24 * (12 + AIRCRAFT.indexOf(a) * 3)),
        nextMaintenance: addMinutes(new Date(), 60 * 24 * (5 + AIRCRAFT.indexOf(a) * 2)),
        notes: a.status === "MAINTENANCE" ? "Scheduled C-check — returns to service in 48h" : null,
      },
    });
    aircraftRecords.push(record);
  }
  console.log(`  ✓ ${aircraftRecords.length} aircraft`);

  /* ------------------------------- flights ----------------------------- */
  const lastArrival = new Map<string, Date>();
  const flightRecords: Array<{
    id: string;
    number: string;
    status: string;
    departure: Date;
    arrival: Date;
    bookedCount: number;
    capacity: number;
    gateCode: string;
    aircraftReg: string | null;
  }> = [];

  const sorted = [...FLIGHTS].sort((a, b) => a.offset - b.offset);
  const gateCursor = new Map<string, number>();

  for (const seed of sorted) {
    const depAirport = airportByCode.get(seed.dep)!;
    const arrAirport = airportByCode.get(seed.arr)!;
    const scheduledDeparture = scheduledAt(seed.offset);
    const scheduledArrival = addMinutes(scheduledDeparture, seed.duration);
    const delay = seed.delay ?? 0;

    // Greedy aircraft allocation: smallest adequate aircraft that is free.
    const candidates = aircraftRecords
      .filter((a) => a.status !== "MAINTENANCE")
      .filter((a) => {
        const free = lastArrival.get(a.id) ?? new Date(0);
        return addMinutes(free, 45) <= scheduledDeparture;
      })
      .sort((a, b) => a.capacity - b.capacity);
    const preferred = seed.duration <= 95 ? candidates.find((a) => a.model.startsWith("ATR")) ?? candidates[0] : candidates[candidates.length - 1];
    const aircraft = preferred ?? null;
    if (aircraft) lastArrival.set(aircraft.id, scheduledArrival);

    const capacity = aircraft?.capacity ?? 186;
    const bookedCount = Math.max(4, Math.round((capacity * seed.load) / 100));

    // Gate allocation round-robin across the departure airport's gates.
    const gates = gatesByAirport.get(seed.dep)!;
    const cursor = gateCursor.get(seed.dep) ?? 0;
    const gate = gates[cursor % gates.length];
    gateCursor.set(seed.dep, cursor + 1);

    const flight = await prisma.flight.create({
      data: {
        flightNumber: seed.number,
        airline: seed.airline ?? "AeroPilot Airways",
        aircraftId: aircraft?.id ?? null,
        departureAirportId: depAirport.id,
        arrivalAirportId: arrAirport.id,
        scheduledDeparture,
        scheduledArrival,
        actualDeparture:
          seed.status === "DEPARTED" || seed.status === "IN_AIR" || seed.status === "LANDED"
            ? addMinutes(scheduledDeparture, delay)
            : null,
        actualArrival:
          seed.status === "LANDED" ? addMinutes(scheduledArrival, delay) : null,
        gateId: gate.id,
        terminalId: gate.terminalId,
        terminalName: gate.terminalName,
        status: seed.status,
        capacity,
        bookedCount,
        baseFare: 4200 + (seed.duration % 60) * 65,
        delayMinutes: delay,
        remarks: seed.remarks ?? null,
      },
    });

    flightRecords.push({
      id: flight.id,
      number: flight.flightNumber,
      status: flight.status,
      departure: scheduledDeparture,
      arrival: scheduledArrival,
      bookedCount,
      capacity,
      gateCode: gate.code,
      aircraftReg: aircraft?.registration ?? null,
    });
  }
  console.log(`  ✓ ${flightRecords.length} flights`);

  /* ----------------------------- passengers ---------------------------- */
  const passengers: Array<Record<string, unknown>> = [];
  const reservations: Array<Record<string, unknown>> = [];
  const checkIns: Array<Record<string, unknown>> = [];

  const checkInRate: Record<string, number> = {
    LANDED: 96,
    IN_AIR: 97,
    DEPARTED: 95,
    BOARDING: 84,
    DELAYED: 52,
    SCHEDULED: 28,
    CANCELLED: 0,
  };
  const boardingRate: Record<string, number> = {
    LANDED: 95,
    IN_AIR: 94,
    DEPARTED: 92,
    BOARDING: 34,
    DELAYED: 0,
    SCHEDULED: 0,
    CANCELLED: 0,
  };

  let sequence = 0;
  for (let fIndex = 0; fIndex < flightRecords.length; fIndex += 1) {
    const flight = flightRecords[fIndex];
    const rowCount = Math.ceil(flight.capacity / 6);
    const business = Math.round(flight.bookedCount * 0.05);
    const premium = Math.round(flight.bookedCount * 0.15);

    for (let i = 0; i < flight.bookedCount; i += 1) {
      sequence += 1;
      const seatRow = Math.floor(i / 6) + 1;
      if (seatRow > rowCount) break;
      const seat = `${seatRow}${SEAT_LETTERS[i % 6]}`;
      const first = FIRST_NAMES[(sequence * 7 + fIndex * 3) % FIRST_NAMES.length];
      const last = LAST_NAMES[(sequence * 11 + fIndex * 5) % LAST_NAMES.length];
      const travelClass = i < business ? "BUSINESS" : i < business + premium ? "PREMIUM" : "ECONOMY";
      const checked = ((i * 37 + fIndex * 13) % 100) < (checkInRate[flight.status] ?? 0);
      const boarded = checked && ((i * 53 + fIndex * 19) % 100) < (boardingRate[flight.status] ?? 0);
      const passengerRef = reference("AP", sequence);
      const passengerId = `psg_${String(sequence).padStart(5, "0")}`;

      passengers.push({
        id: passengerId,
        passengerRef,
        fullName: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${sequence % 97}@example.com`,
        phone: `+91 9${String(700000000 + sequence * 37).slice(-9)}`,
        flightId: flight.id,
        seatNumber: seat,
        travelClass,
        checkInStatus: checked ? "CHECKED_IN" : "NOT_CHECKED_IN",
        boardingStatus: boarded ? "BOARDED" : "NOT_BOARDED",
        frequentFlyerTier: i % 11 === 0 ? "Gold" : i % 17 === 0 ? "Silver" : null,
        specialAssistance: i % 41 === 0 ? "Wheelchair assistance" : null,
        createdAt: flight.departure,
      });

      reservations.push({
        id: `res_${String(sequence).padStart(5, "0")}`,
        bookingRef: reference("BK", sequence + 5000),
        passengerId,
        flightId: flight.id,
        status: flight.status === "CANCELLED" ? "CANCELLED" : "CONFIRMED",
        fare: travelClass === "BUSINESS" ? 18400 : travelClass === "PREMIUM" ? 9600 : 5200,
        channel: ["WEB", "APP", "COUNTER", "AGENT"][sequence % 4],
        createdAt: addMinutes(flight.departure, -60 * 24 * (2 + (sequence % 9))),
      });

      if (checked) {
        checkIns.push({
          id: `chk_${String(sequence).padStart(5, "0")}`,
          passengerId,
          flightId: flight.id,
          checkedInAt: addMinutes(flight.departure, -95 + (sequence % 40)),
          boardingPass: `BP-${passengerRef}-${seat}`,
          desk: `D${1 + (sequence % 6)}`,
          status: "CHECKED_IN",
        });
      }
    }
  }

  for (let i = 0; i < passengers.length; i += 400) {
    await prisma.passenger.createMany({ data: passengers.slice(i, i + 400) as never });
  }
  for (let i = 0; i < reservations.length; i += 400) {
    await prisma.reservation.createMany({ data: reservations.slice(i, i + 400) as never });
  }
  for (let i = 0; i < checkIns.length; i += 400) {
    await prisma.checkIn.createMany({ data: checkIns.slice(i, i + 400) as never });
  }
  console.log(`  ✓ ${passengers.length} passengers, ${reservations.length} reservations, ${checkIns.length} check-ins`);

  /* --------------------------- notifications --------------------------- */
  const byNumber = new Map(flightRecords.map((f) => [f.number, f]));
  const notificationSeeds: Array<{
    type: string;
    severity: string;
    title: string;
    message: string;
    flightNumber?: string;
  }> = [
    { type: "DELAY", severity: "WARNING", title: "AI-220 delayed 120 minutes", message: "Mumbai → Kolkata delayed pending an aircraft swap after engineering inspection.", flightNumber: "AI-220" },
    { type: "DELAY", severity: "WARNING", title: "AI-217 delayed 75 minutes", message: "Chennai → Delhi holding for convective weather at Delhi.", flightNumber: "AI-217" },
    { type: "DELAY", severity: "INFO", title: "AI-215 delayed 45 minutes", message: "Bengaluru → Hyderabad awaiting crew rotation.", flightNumber: "AI-215" },
    { type: "CANCELLATION", severity: "CRITICAL", title: "AI-222 cancelled", message: "Kolkata → Bengaluru cancelled due to insufficient crew coverage. Re-accommodation in progress.", flightNumber: "AI-222" },
    { type: "CANCELLATION", severity: "CRITICAL", title: "AI-226 cancelled", message: "Chennai → Hyderabad cancelled following a destination runway closure.", flightNumber: "AI-226" },
    { type: "BOARDING", severity: "INFO", title: "Boarding open for AI-213", message: "Mumbai → Hyderabad boarding at the assigned gate. Final call in 20 minutes.", flightNumber: "AI-213" },
    { type: "GATE_CHANGE", severity: "WARNING", title: "Gate change — AI-212", message: "Delhi → Kolkata moved gates. Passengers are being informed at the departure concourse.", flightNumber: "AI-212" },
    { type: "BOARDING", severity: "INFO", title: "Boarding open for AI-212", message: "Delhi → Kolkata now boarding. 82% load factor.", flightNumber: "AI-212" },
    { type: "SCHEDULE", severity: "INFO", title: "Scheduled departure bank complete", message: "Morning departure bank has cleared. Next wave begins at 13:00 local." },
    { type: "SCHEDULE", severity: "INFO", title: "Runway 27L inspection", message: "Aerodrome inspection scheduled 22:30–23:00. Expect minor departure spacing on Delhi arrivals." },
  ];

  for (const n of notificationSeeds) {
    const flight = n.flightNumber ? byNumber.get(n.flightNumber) : undefined;
    await prisma.notification.create({
      data: {
        type: n.type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        flightId: flight?.id ?? null,
        read: n.severity === "INFO",
        createdAt: addMinutes(new Date(), -(notificationSeeds.indexOf(n) * 7 + 3)),
      },
    });
  }

  await prisma.auditLog.createMany({
    data: [
      {
        userId: users[0].id,
        userName: users[0].name,
        role: users[0].role,
        action: "system.seed",
        entity: "DemoDataset",
        details: `Loaded ${flightRecords.length} flights, ${passengers.length} passengers across ${AIRPORTS.length} airports`,
        source: "API",
        createdAt: addMinutes(new Date(), -180),
      },
      {
        userId: users[1].id,
        userName: users[1].name,
        role: users[1].role,
        action: "flight.status_change",
        entity: "Flight",
        entityId: byNumber.get("AI-213")?.id ?? null,
        details: "AI-213: SCHEDULED → BOARDING",
        source: "API",
        createdAt: addMinutes(new Date(), -25),
      },
    ],
  });

  const summary = {
    airports: AIRPORTS.length,
    gates: await prisma.gate.count(),
    aircraft: aircraftRecords.length,
    flights: flightRecords.length,
    passengers: passengers.length,
    operationsDate: format(new Date(), "yyyy-MM-dd"),
  };
  console.log("✓ AeroPilot AI demo data ready", summary);
  console.log("  Admin login: admin@aeropilot.ai / Admin@123");
  console.log("  Ops login:   ops@aeropilot.ai / Ops@123");
  console.log("  NOTE: simulated operations environment — data is fictional.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
