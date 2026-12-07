import type { Metadata } from "next";
import SuperAppLanding from "../components/SuperAppLanding";

export const metadata: Metadata = {
  title: "Rava — The AI agency for influencers and brands",
  description:
    "Rava is the super app for creators and brands: brand deals, launch activations, faster payouts, compliance and Conductor, the proactive AI agent that works across web, WhatsApp and LinkedIn.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return <SuperAppLanding />;
}
