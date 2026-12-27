import type { ApplicationType, WorkloadInput } from "@/types/cloud.types";

export interface TrafficTemplate {
  id: string;
  applicationType: ApplicationType;
  description: string;
  isSimulated: true;
  defaults: Omit<WorkloadInput, "scenarioName">;
}

/**
 * Editable, clearly simulated 24-hour RPS profiles for common startup
 * and institutional workloads. Values represent realistic hourly demand
 * shapes (00:00 to 23:00).
 */
export const TRAFFIC_TEMPLATES: readonly TrafficTemplate[] = [
  {
    id: "college-erp",
    applicationType: "College ERP",
    description:
      "Simulated campus portal peaking during attendance, lectures, and afternoon lab sessions (9 AM – 5 PM).",
    isSimulated: true,
    defaults: {
      applicationName: "ABES Campus ERP",
      applicationType: "College ERP",
      users: 2000,
      storageGb: 250,
      dataTransferGb: 400,
      requiresOsControl: false,
      dataMustStayOnCampus: true,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        10, 8, 6, 5, 8, 15, 35, 85, 190, 310, 290, 260, 210, 270, 320, 280, 220,
        140, 95, 70, 50, 35, 22, 14,
      ],
    },
  },
  {
    id: "food-delivery",
    applicationType: "Food Delivery Application",
    description:
      "Simulated sharp double-peak demand during lunch (12–2 PM) and dinner (7–10 PM) rushes.",
    isSimulated: true,
    defaults: {
      applicationName: "QuickBite Delivery",
      applicationType: "Food Delivery Application",
      users: 5000,
      storageGb: 180,
      dataTransferGb: 650,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        45, 25, 18, 12, 10, 14, 28, 65, 110, 95, 140, 260, 420, 390, 210, 130,
        160, 250, 380, 490, 470, 320, 180, 85,
      ],
    },
  },
  {
    id: "ecommerce",
    applicationType: "E-commerce Platform",
    description:
      "Simulated retail storefront rising through the day with strong evening shopping peaks.",
    isSimulated: true,
    defaults: {
      applicationName: "TrendCart Store",
      applicationType: "E-commerce Platform",
      users: 3500,
      storageGb: 400,
      dataTransferGb: 900,
      requiresOsControl: true,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        55, 35, 25, 20, 18, 25, 50, 95, 150, 210, 250, 290, 320, 280, 260, 290,
        340, 390, 440, 480, 510, 420, 240, 110,
      ],
    },
  },
  {
    id: "lms",
    applicationType: "Learning Management System",
    description:
      "Simulated university LMS shared across departments with study peaks in mornings and late evenings.",
    isSimulated: true,
    defaults: {
      applicationName: "EduSphere LMS",
      applicationType: "Learning Management System",
      users: 1500,
      storageGb: 500,
      dataTransferGb: 750,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: true,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        25, 15, 10, 8, 8, 12, 24, 55, 120, 185, 210, 195, 160, 175, 190, 220,
        205, 180, 215, 260, 290, 240, 130, 55,
      ],
    },
  },
  {
    id: "healthcare",
    applicationType: "Healthcare Portal",
    description:
      "Simulated patient records and appointment portal requiring strict on-campus data privacy.",
    isSimulated: true,
    defaults: {
      applicationName: "CareVault Portal",
      applicationType: "Healthcare Portal",
      users: 800,
      storageGb: 600,
      dataTransferGb: 300,
      requiresOsControl: true,
      dataMustStayOnCampus: true,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: false,
      hourlyTraffic: [
        22, 18, 16, 15, 18, 30, 58, 105, 165, 210, 225, 200, 150, 170, 195, 180,
        140, 110, 90, 72, 58, 42, 32, 25,
      ],
    },
  },
  {
    id: "streaming",
    applicationType: "Streaming Platform",
    description:
      "Simulated media platform with high outbound data transfer and heavy prime-time concurrency.",
    isSimulated: true,
    defaults: {
      applicationName: "PulseStream Media",
      applicationType: "Streaming Platform",
      users: 6000,
      storageGb: 1200,
      dataTransferGb: 3500,
      requiresOsControl: true,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        180, 110, 65, 40, 30, 35, 55, 85, 120, 150, 180, 220, 280, 260, 250,
        290, 360, 480, 640, 790, 860, 820, 560, 310,
      ],
    },
  },
  {
    id: "startup-website",
    applicationType: "Startup Website",
    description:
      "Simulated lightweight marketing site or internal CRM suited for low-ops SaaS or PaaS.",
    isSimulated: true,
    defaults: {
      applicationName: "LaunchPad CRM",
      applicationType: "Startup Website",
      users: 120,
      storageGb: 40,
      dataTransferGb: 80,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
      suitableForSaas: true,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        12, 8, 6, 5, 5, 8, 14, 24, 38, 52, 60, 64, 58, 56, 62, 58, 50, 42, 36,
        32, 28, 22, 18, 14,
      ],
    },
  },
  {
    id: "constant",
    applicationType: "Constant Traffic",
    description:
      "Simulated steady 24×7 background service ideal for reserved capacity analysis.",
    isSimulated: true,
    defaults: {
      applicationName: "Telemetry Collector",
      applicationType: "Constant Traffic",
      users: 500,
      storageGb: 300,
      dataTransferGb: 500,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: Array(24).fill(180),
    },
  },
  {
    id: "custom",
    applicationType: "Custom Workload",
    description: "Start from a balanced baseline and edit every hour freely.",
    isSimulated: true,
    defaults: {
      applicationName: "Custom App",
      applicationType: "Custom Workload",
      users: 500,
      storageGb: 100,
      dataTransferGb: 200,
      requiresOsControl: false,
      dataMustStayOnCampus: false,
      suitableForSaas: false,
      sharedAcrossInstitutions: false,
      cloudProcessingPermitted: true,
      hourlyTraffic: [
        20, 18, 15, 14, 15, 22, 35, 60, 95, 120, 135, 140, 130, 125, 135, 145,
        130, 110, 95, 80, 65, 50, 35, 25,
      ],
    },
  },
];

export function getTemplateByType(type: ApplicationType): TrafficTemplate {
  return (
    TRAFFIC_TEMPLATES.find((t) => t.applicationType === type) ??
    TRAFFIC_TEMPLATES[0]
  );
}

export const DEFAULT_WORKLOAD: WorkloadInput = {
  scenarioName: "ABES College ERP — Baseline",
  ...TRAFFIC_TEMPLATES[0].defaults,
  hourlyTraffic: [...TRAFFIC_TEMPLATES[0].defaults.hourlyTraffic],
};
