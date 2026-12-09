import type { Shot } from "@/components/Gallery";
import { portfolioAssets } from "./portfolioAssets";

const { bloodlink, roadguard, tataTrading, bigChat } = portfolioAssets.projects;

export const shots = {
  shopchat: [
    { src: "/shopchat/landing.png", alt: "ShopChat home page with a sample order ticket", width: 1360, height: 860 },
    { src: "/shopchat/store.png", alt: "A customer's view of a shop menu", width: 390, height: 844 },
    { src: "/shopchat/status.png", alt: "Order tracking for a customer", width: 390, height: 844 },
    { src: "/shopchat/menu.png", alt: "Adding a menu from a photo", width: 390, height: 844 },
    { src: "/shopchat/share.png", alt: "Sharing a finished shop by link or QR code", width: 390, height: 844 },
    { src: "/shopchat/orders.png", alt: "Open orders in the owner's dashboard", width: 1000, height: 528 },
    { src: "/shopchat/items.png", alt: "Menu items in the owner's dashboard", width: 1120, height: 528 },
  ],
  bloodlink: [
    { src: bloodlink[0], alt: "BloodLink sign-in screen", width: 360, height: 800 },
    { src: bloodlink[1], alt: "Blood component separation record", width: 480, height: 1024 },
    { src: bloodlink[3], alt: "Donation details with blood components", width: 639, height: 1024 },
    { src: bloodlink[2], alt: "Donor statistics report, personal details blurred", width: 478, height: 1024 },
    { src: bloodlink[4], alt: "Donor question report, personal details blurred", width: 639, height: 1024 },
  ],
  hr: [
    { src: "/hr/home.png", alt: "HR app home screen with its modules", width: 720, height: 1528 },
    { src: "/hr/dashboard.png", alt: "Attendance dashboard for the whole hospital", width: 720, height: 1528 },
    { src: "/hr/roster.png", alt: "Duty rosters by department", width: 720, height: 1528 },
    { src: "/hr/attendance.png", alt: "Attendance trend over seven days", width: 720, height: 1528 },
    { src: "/hr/shifts.png", alt: "Attendance by shift", width: 720, height: 1528 },
    { src: "/hr/shift-creation.png", alt: "Setting up shifts", width: 720, height: 1528 },
    { src: "/hr/recruitment.png", alt: "Recruitment report from request to selection", width: 720, height: 1528 },
    { src: "/hr/summary.png", alt: "Shift and attendance summary report", width: 720, height: 1116 },
    { src: "/hr/departments.png", alt: "Attendance report by department", width: 608, height: 786 },
    { src: "/hr/duty-log.png", alt: "Employee duty log, personal details blurred", width: 720, height: 1528 },
  ],
  roadguard: [
    { src: roadguard[1], alt: "A long stretch of broken road found by the model", width: 764, height: 1024 },
    { src: roadguard[0], alt: "Two defects found in one photo", width: 597, height: 800 },
    { src: roadguard[2], alt: "RoadGuard dashboard with 33 confirmed defects", width: 1024, height: 511 },
  ],
  bigchat: [
    { src: bigChat[1], alt: "A conversation open in BigChat", width: 1024, height: 478 },
    { src: bigChat[2], alt: "BigChat sign-in page", width: 1024, height: 488 },
    { src: bigChat[0], alt: "BigChat home screen", width: 1024, height: 480 },
  ],
  trading: [{ src: tataTrading, alt: "Tata Trading AI dashboard", width: 1024, height: 489 }],
} satisfies Record<string, Shot[]>;
