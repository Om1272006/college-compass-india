import { Layout } from "@/components/layout/Layout";

const Terms = () => (
  <Layout>
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold text-foreground mb-6">Terms of Service</h1>
      <div className="prose prose-sm max-w-none text-muted-foreground space-y-4">
        <p>Last updated: March 2026</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">1. Acceptance of Terms</h2>
        <p>By accessing or using Aarambh Veda, you agree to be bound by these Terms of Service. If you do not agree, please do not use our services.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">2. Use of Services</h2>
        <p>Our platform provides college information, comparison tools, and admission guidance. You agree to use these services only for lawful purposes.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">3. User Accounts</h2>
        <p>You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">4. Limitation of Liability</h2>
        <p>Aarambh Veda provides information for guidance purposes. We are not liable for admission decisions based on information provided on our platform.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">5. Contact</h2>
        <p>For questions regarding these terms, contact us at info@aarambhveda.com.</p>
      </div>
    </div>
  </Layout>
);

export default Terms;
