"use client";

import Image from "next/image";
import Link from "next/link";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getAccountHref } from "@/lib/current-user";
interface FeaturesProps {
  heading: string;
  // subheading?: string;
  description: string;
  imageSrc: string;
}
export default function Features({ heading, description, imageSrc }: FeaturesProps) {
  const { isLoggedIn, user } = useCurrentUser();
  const accountHref = getAccountHref(user);

  return (
    <section className="py-20 bg-white">
      <div className="max-w-4xl mx-auto px-4 flex flex-col md:flex-row items-center justify-center gap-6">
        <div className="max-w-md">
          <p className="text-[#0047AB] font-medium mb-4">Events & Catering services</p>
          <h2 className="text-4xl font-bold mb-6 text-[#081127] leading-tight">
            {heading}
          </h2>
          <p className="text-gray-600 mb-8">{description}</p>
          <div className="space-y-4 mb-8 text-gray-400">
            <div className="flex items-center gap-3">
              <Image src="/varietyText.png" alt="check" width={16} height={16} />
              Browse a variety of event centers effortlessly.
            </div>
            <div className="flex items-center gap-3">
              <Image src="/varietyText.png" alt="check" width={16} height={16} />
              Personalize your booking with catering options.
            </div>
            <div className="flex items-center gap-3">
              <Image src="/varietyText.png" alt="check" width={16} height={16} />
              Experience secure payments and easy management.
            </div>
          </div>
          <div className="flex gap-4">
            <Link href="/event-center" className="bg-[#0047AB] hover:bg-blue-700 text-white px-6 py-2 rounded-md">
              Learn More
            </Link>
            <Link href={isLoggedIn ? accountHref : "/signup"} className="border border-gray-300 hover:bg-gray-50 px-6 py-2 rounded-md text-[#0047AB]">
              {isLoggedIn ? "Go to dashboard" : "Sign up"}
            </Link>
          </div>
        </div>
        <div>
          <Image
            src={imageSrc}
            alt="feature image"
            width={500}
            height={400}
            className="rounded-lg shadow-xl"
            sizes="(max-width: 768px) 100vw, 500px"
          />
        </div>
      </div>
    </section>
  );
}
