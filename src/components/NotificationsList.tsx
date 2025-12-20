"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { NotificationService, NotificationData } from "@/services/NotificationService";
import { formatTimeAgo } from "@/utils/timeUtils";

export default function NotificationsList() {
    const { user } = useAuth();
    const [notifications, setNotifications] = useState<NotificationData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;

        const fetchNotifications = async () => {
            try {
                const data = await NotificationService.getNotifications(user.uid);
                setNotifications(data);
            } catch (err) {
                console.error("Failed to fetch notifications", err);
            } finally {
                setLoading(false);
            }
        };

        fetchNotifications();
    }, [user]);

    const handleMarkAsRead = async (id: string) => {
        try {
            await NotificationService.markAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
        } catch (err) {
            console.error("Failed to mark as read", err);
        }
    };

    if (!user) return null;

    return (
        <div className="bg-white rounded-[2rem] shadow-cozy border-4 border-paper-white p-8 max-w-md w-full">
            <h2 className="text-2xl font-heading text-cozy-charcoal mb-6 flex items-center gap-2">
                <span>🔔</span> Notifications
            </h2>

            {loading ? (
                <div className="space-y-4 animate-pulse">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-16 bg-warm-cream rounded-2xl" />
                    ))}
                </div>
            ) : notifications.length === 0 ? (
                <p className="text-dusty-gray text-center py-8 italic">No new notifications.</p>
            ) : (
                <div className="space-y-4">
                    {notifications.map((n) => (
                        <div
                            key={n.id}
                            onClick={() => n.id && handleMarkAsRead(n.id)}
                            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${n.read ? 'bg-paper-white border-transparent grayscale' : 'bg-warm-cream border-soft-sky-blue shadow-sm'}`}
                        >
                            <p className="text-sm text-cozy-charcoal">
                                <span className="font-bold">Someone</span> {n.type === 'like' ? 'liked your video' : n.type === 'comment' ? 'commented on your video' : 'followed you'}.
                            </p>
                            <p className="text-[10px] text-dusty-gray mt-1 uppercase font-bold tracking-wider">
                                {formatTimeAgo(n.createdAt.toDate())} ago
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
