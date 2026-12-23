import { Phone, Mail, MapPin } from "lucide-react";

export const contactDetails = [
  {
    icon: Phone,
    title: "Phone",
    value: "+91 98765 43210",
    note: "Mon – Sat, 9:00 AM – 7:00 PM",
    href: "tel:+919876543210",
  },
  {
    icon: Mail,
    title: "Email",
    value: "support@autoparts.com",
    note: "We reply within 24 hours",
    href: "mailto:support@autoparts.com",
  },
  {
    icon: MapPin,
    title: "Our Location",
    value: "123 Automotive Street",
    note: "Hyderabad, Telangana 500081, India",
    href: "https://www.google.com/maps/search/?api=1&query=Hyderabad+Telangana",
  },
];

export const whatsapp = "https://wa.me/919876543210";
export const mapEmbed = "https://maps.google.com/maps?q=Hyderabad%2C%20Telangana&t=&z=12&ie=UTF8&iwloc=&output=embed";
export const directions = "https://www.google.com/maps/search/?api=1&query=Automotive+parts+store+Hyderabad";
