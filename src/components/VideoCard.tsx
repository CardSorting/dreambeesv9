"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { SocialService } from "@/services/SocialService";

interface VideoCardProps {
    video: {
        id: string;
        title: string;
        thumbnailUrl: string;
        ownerEmail?: string;
        viewCount?: number;
        likeCount?: number;
        commentCount?: number;
        createdAt?: any;
    };
}

export default function VideoCard({ video }: VideoCardProps) {
    const { user } = useAuth();
    const [liked, setLiked] = useState(false);
    const [likes, setLikes] = useState(video.likeCount || 0);

    useEffect(() => {
        if (user) {
            SocialService.hasLiked(user.uid, video.id).then(setLiked);
        }
    }, [user, video.id]);

    const handleLike = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) return;

        try {
            if (liked) {
                await SocialService.unlikeVideo(user.uid, video.id);
                setLiked(false);
                setLikes(prev => prev - 1);
            } else {
                await SocialService.likeVideo(user.uid, video.id);
                setLiked(true);
                setLikes(prev => prev + 1);
            }
        } catch (err) {
            console.error("Like action failed", err);
        }
    };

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
                <div className="flex items-center justify-between mt-3">
                    <p className="text-sm text-dusty-gray font-medium lowercase flex items-center gap-1.5">
                        <span className="opacity-50 text-xs text-cozy-charcoal/40">by</span>
                        {video.ownerEmail.split('@')[0]}
                    </p>
                    <div className="flex items-center gap-3 text-[10px] font-bold text-cozy-charcoal/40 uppercase tracking-tighter">
                        <span className="flex items-center gap-1">
                            <span className="text-xs">👁️</span> {video.viewCount || 0}
                        </span>
                        <button
                            onClick={handleLike}
                            className={`flex items-center gap-1 transition-all ${liked ? 'text-cloud-pink scale-110' : 'hover:text-cloud-pink'}`}
                        >
                            <span className="text-xs">{liked ? '💖' : '🤍'}</span> {likes}
                        </button>
                        <span className="flex items-center gap-1">
                            <span className="text-xs">💬</span> {video.commentCount || 0}
                        </span>
                    </div>
                </div>
            )}
        </Link>
    );
}
