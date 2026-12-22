import { z } from 'zod';

export const BookCategorySchema = z.enum([
  'hardware',
  'system',
  'programming',
  'database',
  'network',
  'security',
  'ai',
]);

export const CreateBookSchema = z
  .object({
    title: z.string().trim().min(1, 'ต้องระบุชื่อหนังสือ').max(150),
    author: z.string().trim().min(1, 'ต้องระบุชื่อผู้แต่ง').max(100),
    category: BookCategorySchema,
    price: z
      .number()
      .int('ราคาต้องเป็นจำนวนเต็ม')
      .min(0, 'ราคาต้องไม่ติดลบ')
      .max(10000),
    year: z.number().int().min(2500).max(2600),
  })
  .strict();

export const UpdateBookSchema = CreateBookSchema.partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'ต้องระบุข้อมูลที่ต้องการแก้ไขอย่างน้อย 1 เขตข้อมูล',
  });

export const QueryBooksSchema = z.object({
  category: BookCategorySchema.optional(),
  page: z.coerce
    .number()
    .int('page ต้องเป็นจำนวนเต็ม')
    .min(1, 'page ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
    .default(1),
  limit: z.coerce
    .number()
    .int('limit ต้องเป็นจำนวนเต็ม')
    .min(1, 'limit ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
    .max(50, 'limit ต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 50')
    .default(10),
});

export const SearchBooksSchema = z.object({
  q: z
    .string({ error: 'ต้องระบุคำค้น q ใน Query String' })
    .trim()
    .min(1, 'ต้องระบุคำค้น q ใน Query String'),
});

export type CreateBookDto = z.infer<typeof CreateBookSchema>;
export type UpdateBookDto = z.infer<typeof UpdateBookSchema>;
export type QueryBooksDto = z.infer<typeof QueryBooksSchema>;
export type SearchBooksDto = z.infer<typeof SearchBooksSchema>;
