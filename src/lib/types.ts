export type FlightStatus =
  | "SCHEDULED"
  | "BOARDING"
  | "DEPARTED"
  | "IN_AIR"
  | "LANDED"
  | "DELAYED"
  | "CANCELLED";

export type Role = "ADMIN" | "OPS";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Flight {
  id: string;
  flightNumber: string;
  airline: string;
  status: FlightStatus;
  departure: {
    code: string;
    city: string;
    airport: string;
    time: string;
    actual: string | null;
    gate: string | null;
    terminal: string | null;
  };
  arrival: {
    code: string;
    city: string;
    airport: string;
    time: string;
    actual: string | null;
  };
  scheduledDeparture: string;
  actualDeparture: string | null;
  scheduledArrival: string;
  actualArrival: string | null;
  gateId: string | null;
  gate: string | null;
  terminalId: string | null;
  terminal: string | null;
  aircraftId: string | null;
  aircraft: string | null;
  aircraftModel: string | null;
  capacity: number;
  bookedCount: number;
  occupancyPct: number;
  seatsAvailable: number;
  delayMinutes: number;
  baseFare: number;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PassengerSummary {
  id: string;
  passengerRef: string;
  fullName: string;
  email: string;
  phone: string;
  seatNumber: string | null;
  travelClass: string;
  checkInStatus: "CHECKED_IN" | "NOT_CHECKED_IN";
  boardingStatus: "BOARDED" | "NOT_BOARDED";
  frequentFlyerTier: string | null;
  specialAssistance: string | null;
  flightId: string;
  flightNumber: string | null;
  flightStatus: FlightStatus | null;
}

export interface PassengerDetail extends PassengerSummary {
  flight: {
    id: string;
    flightNumber: string;
    status: FlightStatus;
    scheduledDeparture: string;
    scheduledArrival: string;
    departureAirport: { code: string; city: string; name: string };
    arrivalAirport: { code: string; city: string; name: string };
    gate: { code: string; terminal: { name: string } } | null;
    aircraft: { registration: string; model: string } | null;
    capacity: number;
    bookedCount: number;
  };
  reservation: { bookingRef: string; fare: number; status: string; channel: string; createdAt: string } | null;
  checkIn: { boardingPass: string; desk: string | null; checkedInAt: string } | null;
}

export interface FlightDetail {
  flight: Flight;
  passengers: PassengerSummary[];
}

export interface OverviewData {
  operationsDate: string;
  stats: {
    totalFlights: number;
    airborne: number;
    boarding: number;
    delayed: number;
    cancelled: number;
    scheduled: number;
    departed: number;
    landed: number;
    totalPassengers: number;
    checkedIn: number;
    boarded: number;
    availableAircraft: number;
    totalAircraft: number;
    loadFactorPct: number;
    onTimePct: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  passengerDistribution: Array<{ name: string; value: number }>;
  airportActivity: Array<{
    code: string;
    city: string;
    departures: number;
    arrivals: number;
    delayed: number;
    total: number;
  }>;
  hourly: Array<{ hour: string; departures: number; arrivals: number }>;
  aircraft: Array<{
    id: string;
    registration: string;
    model: string;
    capacity: number;
    status: string;
    nextMaintenance: string | null;
  }>;
  recentFlights: Flight[];
  notifications: NotificationItem[];
}

export interface NotificationItem {
  id: string;
  type: "DELAY" | "CANCELLATION" | "GATE_CHANGE" | "BOARDING" | "SCHEDULE";
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  flight?: { flightNumber: string; status: string } | null;
}

export interface AnalyticsData {
  operationsDate: string;
  kpis: {
    loadFactorPct: number;
    onTimePct: number;
    checkInRatePct: number;
    cancellationRatePct: number;
    revenueEstimate: number;
    avgDelayMinutes: number;
    totalBooked: number;
    totalCapacity: number;
    reservations: number;
  };
  statusMix: Array<{ name: string; value: number }>;
  classMix: Array<{ name: string; value: number }>;
  topRoutes: Array<{
    route: string;
    flights: number;
    passengers: number;
    capacity: number;
    delay: number;
    loadFactorPct: number;
  }>;
  delaysByReason: Array<{ flight: string; delay: number; reason: string }>;
  fleetUtilisation: Array<{
    registration: string;
    model: string;
    capacity: number;
    status: string;
    flights: number;
    utilisationPct: number;
  }>;
  hourly: Array<{ hour: string; departures: number; passengers: number }>;
  onTimeTrend: Array<{ window: string; onTime: number }>;
}

export interface AircraftRecord {
  id: string;
  registration: string;
  model: string;
  manufacturer: string;
  capacity: number;
  status: "AVAILABLE" | "IN_SERVICE" | "MAINTENANCE";
  baseAirportId: string | null;
  lastMaintenance: string;
  nextMaintenance: string | null;
  notes: string | null;
  utilisation: number;
  flights: Array<{
    id: string;
    flightNumber: string;
    route: string;
    status: FlightStatus;
    scheduledDeparture: string;
    bookedCount: number;
  }>;
}

export interface AirportRecord {
  id: string;
  code: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
  terminals: Array<{
    id: string;
    name: string;
    gates: Array<{
      id: string;
      code: string;
      status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
      flights: Array<{
        flightNumber: string;
        status: FlightStatus;
        scheduledDeparture: string;
        scheduledArrival: string;
      }>;
    }>;
  }>;
}

export interface AirportActivity {
  code: string;
  city: string;
  name: string;
  terminals: number;
  gates: number;
  departures: number;
  arrivals: number;
  delayed: number;
  passengers: number;
}

export interface ReservationRecord {
  id: string;
  bookingRef: string;
  status: string;
  fare: number;
  channel: string;
  createdAt: string;
  passenger: {
    id: string;
    passengerRef: string;
    fullName: string;
    email: string;
    phone: string;
    seatNumber: string | null;
    travelClass: string;
    checkInStatus: string;
  };
  flight: {
    id: string;
    flightNumber: string;
    status: FlightStatus;
    route: string;
    scheduledDeparture: string;
  };
}

export interface BoardingFlight extends Flight {
  checkedIn: number;
  boarded: number;
  manifestTotal: number;
  boardingPct: number;
}

export interface AuditLogEntry {
  id: string;
  userName: string;
  role: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  source: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  pendingActions?: ChatAction[];
}

export interface ChatAction {
  id: string;
  summary: string;
  tool: string;
  status?: "PENDING" | "EXECUTED" | "REJECTED" | "EXPIRED";
}

export interface ConversationSummary {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  createdAt: string;
}

export interface OptionsData {
  airports: Array<{ id: string; code: string; city: string; name: string }>;
  gates: Array<{
    id: string;
    code: string;
    status: string;
    terminal: { id: string; name: string; airport: { code: string; city: string } };
  }>;
  aircraft: Array<{ id: string; registration: string; model: string; capacity: number; status: string }>;
  statuses: FlightStatus[];
}
