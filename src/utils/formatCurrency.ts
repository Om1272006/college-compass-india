export function formatCurrency(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  } else if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  } else if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(0)}K`;
  }
  return `₹${amount}`;
}

export interface College {
  id: number;
  name: string;
  city: string;
  state: string;
  type: string;
  established: number;
  approvals: string[];
  campusArea: number;
  courses: string[];
  avgFees: number;
  admissionExams: string[];
  highestPackage: number;
  avgPackage: number;
  topRecruiters: string[];
  infrastructure: string[];
  rating: number;
  image?: string;
  description?: string;
  slug?: string;
}
