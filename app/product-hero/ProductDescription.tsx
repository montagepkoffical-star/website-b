"use client";

import { ChevronDown } from "lucide-react";
import { parseDescriptionBlocks } from "./utils";

/** Expandable product description rendered below purchase actions across all product pages. */
export default function ProductDescription({ description }: { description?: string }) {
  const blocks = parseDescriptionBlocks(description);
  if (!blocks.length) return null;

  return (
    <details className="description">
      <summary className="description-trigger">
        <span>Product description</span>
        <span className="description-trigger-icon" aria-hidden="true">
          <ChevronDown />
        </span>
      </summary>
      <div className="description-body">
        {blocks.map((block, index) => {
          if (block.type === "heading") {
            return <h2 key={index} className="description-heading">{block.text}</h2>;
          }
          if (block.type === "list") {
            return (
              <ul key={index} className="description-list">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    {item.label ? <><strong>{item.label}:</strong> {item.text}</> : item.text}
                  </li>
                ))}
              </ul>
            );
          }
          return <p key={index}>{block.text}</p>;
        })}
      </div>
    </details>
  );
}
