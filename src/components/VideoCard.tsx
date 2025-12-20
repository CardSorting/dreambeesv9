"use client";

import Link from "next/link";

interface VideoCardProps {
    video: {
        id: string;
        title: string;
        thumbnailUrl: string;
        ownerEmail?: string;
        createdAt?: any;
    };
}

export default function VideoCard({ video }: VideoCardProps) {
    return (
        <Link href={`/watch/${video.id}`} className="group block">
            <div className="relative aspect-video rounded-[2rem] overflow-hidden bg-white border-4 border-paper-white mb-4 transition-all group-hover:shadow-cozy group-hover:border-soft-sky-blue group-hover:-translate-y-1">
                <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105"
                />
            </div>
            <h3 className="font-heading text-xl text-cozy-charcoal line-clamp-2 leading-tight mb-2 group-hover:text-cloud-pink transition-colors">
                {video.title}
            </h3>
            {video.ownerEmail && (
                <p className="text-sm text-dusty-gray font-medium lowercase flex items-center gap-1.5">
                    <span className="opacity-50 text-xs">by</span>
                    {video.ownerEmail.split('@')[0]}
                </p>
            )}
        </Link>
    );
}
