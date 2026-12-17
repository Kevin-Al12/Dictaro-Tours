export interface WaterProduct { id: string; code: string; description: string; price: number; trackStock: boolean; stock: number }
export interface WaterData {
  products: WaterProduct[];
  bottles: { id: string; name: string; phone: string | null; lent: number }[];
  movements: { id: string; type: string; quantity: number; note: string | null; createdBy: string | null; createdAt: string; product: { description: string } }[];
  today: { count: number; total: number };
}
