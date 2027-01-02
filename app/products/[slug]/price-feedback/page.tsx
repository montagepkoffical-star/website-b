import { notFound } from "next/navigation";
import { getPublishedProduct } from "../../../catalog.server";
import FeedbackClient from "./FeedbackClient";
export default async function PriceFeedbackPage({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;const product=await getPublishedProduct(slug);if(!product)notFound();
  return <FeedbackClient slug={slug} productId={product.id} productName={product.hero.name} />;
}
