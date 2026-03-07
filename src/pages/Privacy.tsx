import { Layout } from "@/components/layout/Layout";

const Privacy = () => (
  <Layout>
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold text-foreground mb-6">Privacy Policy</h1>
      <div className="prose prose-sm max-w-none text-muted-foreground space-y-4">
        <p>Last updated: March 2026</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">1. Information We Collect</h2>
        <p>We collect information you provide directly, such as your name, email address, phone number, and educational preferences when you create an account, fill out forms, or contact us.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">2. How We Use Your Information</h2>
        <p>We use the information to provide and improve our services, match you with suitable colleges and courses, send relevant updates, and respond to your inquiries.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">3. Data Protection</h2>
        <p>We implement appropriate security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction.</p>
        <h2 className="text-xl font-semibold text-foreground mt-6">4. Contact Us</h2>
        <p>If you have questions about this Privacy Policy, please contact us at info@aarambhveda.com.</p>
      </div>
    </div>
  </Layout>
);

export default Privacy;
