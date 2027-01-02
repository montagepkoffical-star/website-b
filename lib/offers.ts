import { createSupabaseServerClient } from "./supabase/server";
import { adminConfig } from "../app/api/orders/supabase-admin";
export type AppliedCoupon={code:string;kind:"review20"|"feedback15";discountMinor:number};
export async function quoteOffers(baseTotal:number,codes:string[]):Promise<{totalMinor:number;appliedCoupons:AppliedCoupon[];userId:string|null;userEmail?:string;error?:string}> {
  const clean=[...new Set(codes.map(code=>code.trim().toUpperCase()).filter(Boolean))].sort();
  if(clean.length!==codes.filter(Boolean).length||clean.length>2||clean.some(code=>! /^(REVIEW20|SAVE15)-[A-F0-9]{6}$/.test(code)))return {totalMinor:baseTotal,appliedCoupons:[],userId:null,error:"Enter a valid coupon code."};
  const client=await createSupabaseServerClient();const {data:{user}}=await client.auth.getUser();
  if(clean.length&&!user?.email_confirmed_at)return {totalMinor:baseTotal,appliedCoupons:[],userId:null,error:"Log in to use your personal coupon."};
  if(!clean.length)return {totalMinor:baseTotal,appliedCoupons:[],userId:user?.id||null,userEmail:user?.email_confirmed_at ? user.email : undefined};
  const admin=adminConfig();if(!admin)return {totalMinor:baseTotal,appliedCoupons:[],userId:user?.id||null,error:"Coupons are temporarily unavailable."};
  const endpoint=new URL(`${admin.base}/rest/v1/customer_coupons`);endpoint.searchParams.set("code",`in.(${clean.join(",")})`);endpoint.searchParams.set("select","code,kind,customer_id,redeemed_at");
  const response=await fetch(endpoint,{headers:{apikey:admin.key},cache:"no-store"});
  if(!response.ok)return {totalMinor:baseTotal,appliedCoupons:[],userId:user!.id,error:"Could not check coupon."};
  const rows=await response.json() as {code:string;kind:"review20"|"feedback15";customer_id:string;redeemed_at:string|null}[];
  if(rows.length!==clean.length||rows.some(row=>row.customer_id!==user!.id||row.redeemed_at)||new Set(rows.map(row=>row.kind)).size!==rows.length)return {totalMinor:baseTotal,appliedCoupons:[],userId:user!.id,error:"This coupon is unavailable for your account."};
  let totalMinor=baseTotal;const appliedCoupons:AppliedCoupon[]=[];
  for(const row of rows.sort((a,b)=>a.code.localeCompare(b.code))){const discountMinor=Math.round(totalMinor*(row.kind==='review20'?20:15)/100);totalMinor-=discountMinor;appliedCoupons.push({code:row.code,kind:row.kind,discountMinor});}
  return {totalMinor,appliedCoupons,userId:user!.id,userEmail:user!.email};
}
