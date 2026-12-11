import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import AdminPortal from "@/pages/AdminPortal";
import AuthPage from "@/pages/AuthPage";
import EnrollPage from "@/pages/EnrollPage";
import LandingPage from "@/pages/LandingPage";
import StudentDashboard from "@/pages/StudentDashboard";

function renderWithProviders(ui: React.ReactElement, route = "/") {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </AuthProvider>,
  );
}

describe("Aadhyra Academy 5 Core Pages", () => {
  it("renders LandingPage with 4 skills, 45-day roadmap, ₹49 demo and ₹1,499 bundle CTAs", () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText(/Prepare Your Teen for the Future in 45 Days This Summer/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Book ₹49 Weekend Live Demo/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Join 45-Day Bundle — ₹1,499/i)).toBeInTheDocument();

    // Radix FAQ Accordion & Dialog interactions
    fireEvent.click(screen.getByRole("button", { name: /Why is the weekend live demo ₹49/i }));
    expect(screen.getByText(/adjusted against your fee/i)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Questions\? Chat with Admissions on WhatsApp/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp Admissions Support/i)).toBeInTheDocument();
  });

  it("switches program tabs and enforces Class 10th vs Class 11th–12th batch separation on EnrollPage", () => {
    renderWithProviders(<EnrollPage />, "/enroll");
    expect(screen.getByText(/Pay ₹1,499 Securely via Razorpay/i)).toBeInTheDocument();
    expect(screen.getByText(/Class 10th • Morning Batch A/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Class 12th/i }));
    expect(screen.getByText(/Class 11th–12th • Morning Batch A/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Weekend Live Demo Session/i }));
    expect(screen.getByText(/Pay ₹49 Securely via Razorpay/i)).toBeInTheDocument();
  });

  it("toggles between Sign In and Create Account on AuthPage", () => {
    renderWithProviders(<AuthPage />);
    expect(screen.getByText(/Welcome Back/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Create Account/i }));
    expect(screen.getByRole("button", { name: /Create Student Account/i })).toBeInTheDocument();
  });

  it("renders StudentDashboard with live class card, recordings filter, and Star Referral certificate", () => {
    renderWithProviders(<StudentDashboard />);
    expect(screen.getByText(/Join Today's Live Class/i)).toBeInTheDocument();
    expect(screen.getByText(/Refer & Earn Star Certificate/i)).toBeInTheDocument();
  });

  it("renders AdminPortal with KPI cards and switches across all 3 management tabs", () => {
    renderWithProviders(<AdminPortal />);
    expect(screen.getByText(/Operations & Batch Control/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Paid Enrollments & Demo Leads/i }));
    expect(screen.getByText(/Export CSV/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Star Certificates & Completion/i }));
    expect(screen.getByText(/Verified Referrals/i)).toBeInTheDocument();
  });
});
