import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(request:Request){
  const client=await createSupabaseServerClient();const {data:{user}}=await client.auth.getUser();
  if(!user?.email_confirmed_at)return NextResponse.json({message:"Log in to claim your one-time code."},{status:401});
  const body=await request.json().catch(()=>null) as {productId?:string;reasons?:string[];acceptablePrice?:string;purchaseTiming?:string}|null;
  if(!body||!uuid.test(body.productId||"")||!Array.isArray(body.reasons)||!body.reasons.length)return NextResponse.json({message:"Complete the questions first."},{status:400});
  const {data,error}=await client.rpc("submit_price_feedback",{p_product_id:body.productId,p_reasons:body.reasons,p_acceptable_price:body.acceptablePrice,p_purchase_timing:body.purchaseTiming});
  if(error)return NextResponse.json({message:error.message},{status:400});
  return NextResponse.json(data,{headers:{"cache-control":"no-store"}});
}
