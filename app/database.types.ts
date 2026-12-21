
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "private": {
          Tables: {
            "supplier_variants": {
                  Row: {
                    "cost_currency": string | null,"cost_minor": number | null,"estimated_delivery_max_days": number | null,"estimated_delivery_min_days": number | null,"id": string,"is_preferred": boolean,"source_url": string | null,"stock_checked_at": string | null,"supplier_id": string,"supplier_sku": string,"supplier_stock_quantity": number | null,"supplier_stock_status": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_currency"?: string | null,"cost_minor"?: number | null,"estimated_delivery_max_days"?: number | null,"estimated_delivery_min_days"?: number | null,"id"?: string,"is_preferred"?: boolean,"source_url"?: string | null,"stock_checked_at"?: string | null,"supplier_id": string,"supplier_sku": string,"supplier_stock_quantity"?: number | null,"supplier_stock_status"?: string,"variant_id": string
                  }
                  Update: {
                    "cost_currency"?: string | null,"cost_minor"?: number | null,"estimated_delivery_max_days"?: number | null,"estimated_delivery_min_days"?: number | null,"id"?: string,"is_preferred"?: boolean,"source_url"?: string | null,"stock_checked_at"?: string | null,"supplier_id"?: string,"supplier_sku"?: string,"supplier_stock_quantity"?: number | null,"supplier_stock_status"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "supplier_variants_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "contact_details": Json | null,"created_at": string,"external_reference": string | null,"fulfillment_origin": string | null,"id": string,"name": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_details"?: Json | null,"created_at"?: string,"external_reference"?: string | null,"fulfillment_origin"?: string | null,"id"?: string,"name": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "contact_details"?: Json | null,"created_at"?: string,"external_reference"?: string | null,"fulfillment_origin"?: string | null,"id"?: string,"name"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "announcements": {
                  Row: {
                    "created_at": string,"destination": string | null,"ends_at": string | null,"id": string,"is_active": boolean,"is_dismissible": boolean,"message": string,"priority": number,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"destination"?: string | null,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"is_dismissible"?: boolean,"message": string,"priority"?: number,"starts_at": string
                  }
                  Update: {
                    "created_at"?: string,"destination"?: string | null,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"is_dismissible"?: boolean,"message"?: string,"priority"?: number,"starts_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "description": string | null,"id": string,"is_active": boolean,"name": string,"parent_id": string | null,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"parent_id"?: string | null,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "description"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"parent_id"?: string | null,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"product_categories": {
                  Row: {
                    "category_id": string,"is_primary": boolean,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"is_primary"?: boolean,"product_id": string
                  }
                  Update: {
                    "category_id"?: string,"is_primary"?: boolean,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_categories_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_faqs": {
                  Row: {
                    "answer": string,"id": string,"is_enabled": boolean,"product_id": string,"question": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"id"?: string,"is_enabled"?: boolean,"product_id": string,"question": string,"sort_order"?: number
                  }
                  Update: {
                    "answer"?: string,"id"?: string,"is_enabled"?: boolean,"product_id"?: string,"question"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_faqs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_highlights": {
                  Row: {
                    "description": string | null,"icon_key": string | null,"id": string,"is_enabled": boolean,"label": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"icon_key"?: string | null,"id"?: string,"is_enabled"?: boolean,"label": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "description"?: string | null,"icon_key"?: string | null,"id"?: string,"is_enabled"?: boolean,"label"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_highlights_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_media": {
                  Row: {
                    "alt_text": string | null,"external_url": string | null,"focal_x": number | null,"focal_y": number | null,"height": number | null,"id": string,"is_primary": boolean,"is_published": boolean,"media_type": string,"duration_seconds": number | null,"mime_type": string | null,"product_id": string,"sort_order": number,"storage_bucket": string | null,"storage_path": string | null,"variant_id": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_text"?: string | null,"external_url"?: string | null,"focal_x"?: number | null,"focal_y"?: number | null,"height"?: number | null,"id"?: string,"is_primary"?: boolean,"is_published"?: boolean,"media_type": string,"duration_seconds": number | null,"mime_type": string | null,"product_id": string,"sort_order"?: number,"storage_bucket"?: string | null,"storage_path"?: string | null,"variant_id"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "alt_text"?: string | null,"external_url"?: string | null,"focal_x"?: number | null,"focal_y"?: number | null,"height"?: number | null,"id"?: string,"is_primary"?: boolean,"is_published"?: boolean,"media_type"?: string,"duration_seconds"?: number | null,"mime_type"?: string | null,"product_id"?: string,"sort_order"?: number,"storage_bucket"?: string | null,"storage_path"?: string | null,"variant_id"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_media_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_media_variant_id_product_id_fkey"
      columns: ["variant_id","product_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id","product_id"]
    }
                  ]
                },"product_option_values": {
                  Row: {
                    "id": string,"label": string,"option_id": string,"product_id": string,"sort_order": number,"swatch_hex": string | null,"value_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"label": string,"option_id": string,"product_id": string,"sort_order"?: number,"swatch_hex"?: string | null,"value_key": string
                  }
                  Update: {
                    "id"?: string,"label"?: string,"option_id"?: string,"product_id"?: string,"sort_order"?: number,"swatch_hex"?: string | null,"value_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_option_values_option_id_product_id_fkey"
      columns: ["option_id","product_id"]
isOneToOne: false
      referencedRelation: "product_options"
      referencedColumns: ["id","product_id"]
    }
                  ]
                },"product_options": {
                  Row: {
                    "display_type": string,"id": string,"key": string,"name": string,"product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "display_type": string,"id"?: string,"key": string,"name": string,"product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "display_type"?: string,"id"?: string,"key"?: string,"name"?: string,"product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_options_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_relations": {
                  Row: {
                    "created_at": string,"is_active": boolean,"priority": number,"product_id": string,"related_product_id": string,"relation_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_active"?: boolean,"priority"?: number,"product_id": string,"related_product_id": string,"relation_type": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"is_active"?: boolean,"priority"?: number,"product_id"?: string,"related_product_id"?: string,"relation_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_relations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_relations_related_product_id_fkey"
      columns: ["related_product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_sections": {
                  Row: {
                    "content": NonNullable<Json>,"id": string,"is_enabled": boolean,"product_id": string,"section_type": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"id"?: string,"is_enabled"?: boolean,"product_id": string,"section_type": string,"sort_order"?: number
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"id"?: string,"is_enabled"?: boolean,"product_id"?: string,"section_type"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_sections_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "availability_checked_at": string | null,"availability_status": string,"compare_at_price_minor": number | null,"created_at": string,"id": string,"inventory_mode": string,"is_active": boolean,"is_default": boolean,"option_signature": string,"price_minor": number,"product_id": string,"sku": string,"sort_order": number,"stock_quantity": number | null,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_checked_at"?: string | null,"availability_status"?: string,"compare_at_price_minor"?: number | null,"created_at"?: string,"id"?: string,"inventory_mode"?: string,"is_active"?: boolean,"is_default"?: boolean,"option_signature": string,"price_minor": number,"product_id": string,"sku": string,"sort_order"?: number,"stock_quantity"?: number | null,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "availability_checked_at"?: string | null,"availability_status"?: string,"compare_at_price_minor"?: number | null,"created_at"?: string,"id"?: string,"inventory_mode"?: string,"is_active"?: boolean,"is_default"?: boolean,"option_signature"?: string,"price_minor"?: number,"product_id"?: string,"sku"?: string,"sort_order"?: number,"stock_quantity"?: number | null,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "brand": string | null,"card_attribute": string | null,"created_at": string,"currency": string,"description": string | null,"id": string,"is_featured": boolean,"name": string,"published_at": string | null,"recommendation_enabled": boolean,"seo_description": string | null,"seo_title": string | null,"shipping_profile_id": string | null,"short_description": string | null,"slug": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"card_attribute"?: string | null,"created_at"?: string,"currency": string,"description"?: string | null,"id"?: string,"is_featured"?: boolean,"name": string,"published_at"?: string | null,"recommendation_enabled"?: boolean,"seo_description"?: string | null,"seo_title"?: string | null,"shipping_profile_id"?: string | null,"short_description"?: string | null,"slug": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "brand"?: string | null,"card_attribute"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"id"?: string,"is_featured"?: boolean,"name"?: string,"published_at"?: string | null,"recommendation_enabled"?: boolean,"seo_description"?: string | null,"seo_title"?: string | null,"shipping_profile_id"?: string | null,"short_description"?: string | null,"slug"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_shipping_profile_id_fkey"
      columns: ["shipping_profile_id"]
isOneToOne: false
      referencedRelation: "shipping_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string | null,"created_at": string,"display_name": string,"id": string,"moderation_status": string,"product_id": string,"published_at": string | null,"rating": number,"title": string | null,"verified_purchase": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"display_name": string,"id"?: string,"moderation_status"?: string,"product_id": string,"published_at"?: string | null,"rating": number,"title"?: string | null,"verified_purchase"?: boolean
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"moderation_status"?: string,"product_id"?: string,"published_at"?: string | null,"rating"?: number,"title"?: string | null,"verified_purchase"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"shipping_profiles": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string,"public_summary": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"public_summary"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"public_summary"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"variant_option_values": {
                  Row: {
                    "option_id": string,"product_id": string,"value_id": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "option_id": string,"product_id": string,"value_id": string,"variant_id": string
                  }
                  Update: {
                    "option_id"?: string,"product_id"?: string,"value_id"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "variant_option_values_value_id_option_id_product_id_fkey"
      columns: ["value_id","option_id","product_id"]
isOneToOne: false
      referencedRelation: "product_option_values"
      referencedColumns: ["id","option_id","product_id"]
    },{
      foreignKeyName: "variant_option_values_variant_id_product_id_fkey"
      columns: ["variant_id","product_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id","product_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "private": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
