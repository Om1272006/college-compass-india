import { Layout } from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Phone, Mail, Clock } from "lucide-react";
import { SiteText } from "@/components/common/SiteText";

const Contact = () => (
  <Layout>
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <SiteText as="h1" contentKey="contact.title" className="text-3xl font-bold text-foreground mb-2 block" />
      <SiteText as="p" contentKey="contact.description" className="text-muted-foreground mb-8 block" />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-5 w-5 text-primary" /> Our Office
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Mirzapur, Uttar Pradesh, India
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Phone className="h-5 w-5 text-primary" /> Phone
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            +91 9643689903
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5 text-primary" /> Email
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            info@aarambhveda.com
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-primary" /> Working Hours
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Mon - Sat: 9:00 AM - 6:00 PM
          </CardContent>
        </Card>
      </div>
    </div>
  </Layout>
);

export default Contact;
