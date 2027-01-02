import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { adminConfig } from "../orders/supabase-admin";
import { normalizePakistaniPhoneForOrder } from "../../checkout/phone";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(request:Request){
  const client=await createSupabaseServerClient();const {data:{user}}=await client.auth.getUser();
  if(!user?.email||!user.email_confirmed_at)return NextResponse.json({message:"Log in with a confirmed email to review."},{status:401});
  const form=await request.formData();const orderNumber=String(form.get("orderNumber")||"");const productId=String(form.get("productId")||"");const phone=String(form.get("phone")||"");const body=String(form.get("body")||"").trim();const rating=Number(form.get("rating"));const file=form.get("file");
  if(!/^\d{3,12}$/.test(orderNumber)||!uuid.test(productId)||!Number.isInteger(rating)||rating<1||rating>5||body.length<10||body.length>2000)return NextResponse.json({message:"Check your review details."},{status:400});
  const admin=adminConfig();if(!admin)return NextResponse.json({message:"Reviews are temporarily unavailable."},{status:503});
  const endpoint=new URL(`${admin.base}/rest/v1/orders`);endpoint.searchParams.set("order_number",`eq.${orderNumber}`);endpoint.searchParams.set("select","id,customer_id,customer_email,customer_phone,status");endpoint.searchParams.set("limit","1");
  const response=await fetch(endpoint,{headers:{apikey:admin.key},cache:"no-store"});if(!response.ok)return NextResponse.json({message:"Could not verify order."},{status:503});
  const orders=await response.json() as {id:string;customer_id:string|null;customer_email:string;customer_phone:string;status:string}[];const order=orders[0];
  if(!order||order.customer_email.toLowerCase()!==user.email.toLowerCase()||order.customer_id&&order.customer_id!==user.id)return NextResponse.json({message:"Order was not found for this account."},{status:403});
  if(order.status!=="fulfilled")return NextResponse.json({message:"You can review this product after your order is fulfilled."},{status:409});
  if(!order.customer_id){
    if(normalizePakistaniPhoneForOrder(phone)!==order.customer_phone)return NextResponse.json({message:"Enter the phone number used for this guest order."},{status:403});
    const link=new URL(`${admin.base}/rest/v1/orders`);link.searchParams.set("id",`eq.${order.id}`);link.searchParams.set("customer_id","is.null");
    const linked=await fetch(link,{method:"PATCH",headers:{apikey:admin.key,"content-type":"application/json",Prefer:"return=representation"},body:JSON.stringify({customer_id:user.id}),cache:"no-store"});
    if(!linked.ok||!(await linked.json() as unknown[]).length)return NextResponse.json({message:"Could not link this order."},{status:409});
  }
  const itemsUrl=new URL(`${admin.base}/rest/v1/order_items`);itemsUrl.searchParams.set("order_id",`eq.${order.id}`);itemsUrl.searchParams.set("product_id",`eq.${productId}`);itemsUrl.searchParams.set("select","id");itemsUrl.searchParams.set("limit","1");
  const items=await fetch(itemsUrl,{headers:{apikey:admin.key},cache:"no-store"});if(!items.ok||!(await items.json() as unknown[]).length)return NextResponse.json({message:"This product is not in that order."},{status:403});
  let imagePath:string|null=null;
  if(file instanceof File){
    if(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))return NextResponse.json({message:"Choose a JPG, PNG or WebP photo under 5 MB."},{status:400});
    const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';imagePath=`${user.id}/${crypto.randomUUID()}.${extension}`;
    const upload=await fetch(`${admin.base}/storage/v1/object/review-photos/${imagePath}`,{method:"POST",headers:{apikey:admin.key,Authorization:`Bearer ${admin.key}`,'content-type':file.type,'x-upsert':'false'},body:await file.arrayBuffer(),cache:"no-store"});
    if(!upload.ok)return NextResponse.json({message:"Could not upload your photo."},{status:503});
  }
  const {data,error}=await client.rpc("submit_verified_review",{p_order_id:order.id,p_product_id:productId,p_rating:rating,p_body:body,p_image_path:imagePath});
  if(error)return NextResponse.json({message:error.code==='23505'?"You already reviewed this product for that order.":error.message},{status:409});
  return NextResponse.json(data,{headers:{"cache-control":"no-store"}});
}
