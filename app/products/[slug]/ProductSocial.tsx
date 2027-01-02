"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import "./product-social.css";

export type SocialStats = { todayOrders: number; lifetimeOrders: number; reviewCount: number; rewardedReviews: number };
export type PublicReview = { id:string; rating:number; display_name:string; body:string; incentive_disclosed:boolean; created_at:string; image?:string };
export function OrderProgress({stats}: {stats:SocialStats}) {
  const today = Number(stats.todayOrders)||0;
  return <div className="order-progress" aria-label={`${today} of 10 orders today`}><div className="order-progress-top"><strong>{today} of 10 orders today</strong>{stats.lifetimeOrders>0 && <span>{stats.lifetimeOrders} purchased</span>}</div><div className="order-progress-track" role="progressbar" aria-valuenow={Math.min(today,10)} aria-valuemin={0} aria-valuemax={10}><span style={{width:`${Math.min(today*10,100)}%`}} /></div><small>{today<10 ? `${10-today} to today's goal` : "Today's goal reached"}</small></div>;
}
export function PriceFeedbackLink({slug,placement}: {slug:string;placement:"desktop"|"mobile"}) {
  return <Link className={`price-feedback-link price-feedback-${placement}`} href={`/products/${encodeURIComponent(slug)}/price-feedback`}><span className="price-feedback-copy"><strong>Price holding you back?</strong><small>Tell us why to claim your offer</small></span><span className="price-feedback-value"><strong>15%</strong><small>OFF</small></span></Link>;
}
export function RefundGuarantee({placement}: {placement:"desktop"|"mobile"}) {
  return <Link className={`refund-guarantee refund-guarantee-${placement}`} href="/return-refund-policy"><span className="refund-guarantee-icon"><ShieldCheck size={25} aria-hidden /></span><span className="refund-guarantee-copy"><strong>48-hour money-back guarantee</strong><small>Wrong or damaged item? Report it within 48 hours for a full refund.</small></span><span className="refund-guarantee-policy">Policy</span></Link>;
}
export default function ProductSocial({productId,slug,stats,reviews}: {productId:string;slug:string;stats:SocialStats;reviews:PublicReview[]}) {
  const router=useRouter();
  const [orderId,setOrderId]=useState(""); const [phone,setPhone]=useState(""); const [rating,setRating]=useState(5); const [body,setBody]=useState("");
  const [photo,setPhoto]=useState<File|null>(null); const [busy,setBusy]=useState(false); const [notice,setNotice]=useState(""); const [code,setCode]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const form=new FormData();form.set("orderNumber",orderId);form.set("phone",phone);form.set("productId",productId);form.set("rating",String(rating));form.set("body",body);if(photo)form.set("file",photo);
      const response=await fetch("/api/reviews",{method:"POST",body:form});const result=await response.json();if(response.status===401){router.push(`/account?next=${encodeURIComponent(`/products/${slug}#reviews`)}`);return;}if(!response.ok)throw new Error(result.message||"Review could not be saved");setNotice("Thank you. Your verified review is live.");setCode(result.couponCode||"");setBody("");setPhoto(null);router.refresh();
    }catch(error){setNotice(error instanceof Error?error.message:"Please try again");}finally{setBusy(false);}
  }
  return <section className="product-social" id="reviews" aria-labelledby="review-heading"><div className="product-social-head"><div><p className="social-eyebrow">VERIFIED CUSTOMER REVIEWS</p><h2 id="review-heading">What buyers think</h2><p>{reviews.length ? `${reviews.length} honest customer ${reviews.length===1?"review":"reviews"}` : "Be the first to share your experience."}</p></div><div className="review-offer">{stats.rewardedReviews<5?<><span className="review-offer-kicker">FIRST 5 VERIFIED REVIEWS</span><div className="review-offer-value"><strong>20% OFF</strong><span>your next order</span></div><p>{5-stats.rewardedReviews} of 5 rewards left</p><small>Order this product, then leave an honest review after delivery. Any rating qualifies. Photo optional.</small><a href="#review-form">Leave a review <span aria-hidden>→</span></a></>:<><span className="review-offer-kicker">REVIEW REWARD</span><strong className="review-offer-claimed">All 5 rewards claimed</strong><p>You can still share your honest review after delivery.</p><a href="#review-form">Leave a review <span aria-hidden>→</span></a></>}</div></div>
    {reviews.length>0 && <div className="review-list">{reviews.map(review=><article key={review.id} className="review-card"><div aria-label={`${review.rating} of 5 stars`} className="review-stars">{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</div><strong>{review.display_name}</strong><span className="review-verified">Verified purchase{review.incentive_disclosed?" · Discount received":""}</span><p>{review.body}</p>{review.image && <Image unoptimized src={review.image} alt="Customer photo of this product" width={110} height={110} />}</article>)}</div>}
    <div className="review-form-wrap" id="review-form"><div><h3>Ordered this product?</h3><p>Please leave a review after your order is fulfilled. Sign in to verify your purchase; you can add a photo if you like.</p><Link href={`/account?next=${encodeURIComponent(`/products/${slug}#reviews`)}`}>Log in or sign up →</Link></div><form onSubmit={event=>void submit(event)}><label>Order number<input value={orderId} onChange={event=>setOrderId(event.target.value)} inputMode="numeric" placeholder="From your order confirmation" required /></label><label>Order phone number<input value={phone} onChange={event=>setPhone(event.target.value)} placeholder="For older guest orders" /></label><label>Rating<select value={rating} onChange={event=>setRating(Number(event.target.value))}>{[5,4,3,2,1].map(value=><option key={value} value={value}>{value} stars</option>)}</select></label><label>Your review<textarea value={body} onChange={event=>setBody(event.target.value)} minLength={10} maxLength={2000} placeholder="What was your experience?" required /></label><label className="review-photo-label">Add a photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setPhoto(event.target.files?.[0]||null)} /></label><button disabled={busy}>{busy?"Submitting…":"Submit review"}</button>{notice && <p role="status">{notice}</p>}{code && <p className="review-code">Your next-order code: <strong>{code}</strong> <button type="button" onClick={()=>void navigator.clipboard.writeText(code)}>Copy</button></p>}</form></div>
  </section>;
}
