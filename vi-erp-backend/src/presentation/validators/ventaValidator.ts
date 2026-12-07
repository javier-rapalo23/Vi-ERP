import { z } from "zod";

export const createSaleSchema = z.object({
  customerId: z.number().int().positive("Customer ID must be a positive number"),
  paymentMethod: z.enum(["CASH", "TRANSFER", "CARD"], {
    errorMap: () => ({ message: "Payment method must be CASH, TRANSFER or CARD" }),
  }),
  products: z.array(
    z.object({
      id: z.number().int().positive("Product ID must be a positive number"),
      quantity: z.number().int().positive("Quantity must be a positive number"),
      price: z.number().positive("Price must be a positive number"),
    })
  ).min(1, "Must include at least one product"),
  /** Solo con CAI en modo TALONARIO: el número impreso del talonario (FIS-NUM-06). */
  numeroTalonario: z.number().int().positive().max(99_999_999).optional(),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
