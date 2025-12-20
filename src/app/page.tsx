"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, limit, getDocs, startAfter, QueryDocumentSnapshot } from "firebase/firestore";
import VideoCard from "@/components/VideoCard";

export default function HomePage() {
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const fetchVideos = async (isLoadMore = false) => {
    try {
      setLoading(true);
      let vQuery = query(
        collection(db, "videos"),
        orderBy("createdAt", "desc"),
        limit(12)
      );

      if (isLoadMore && lastDoc) {
        vQuery = query(
          collection(db, "videos"),
          orderBy("createdAt", "desc"),
          startAfter(lastDoc),
          limit(12)
        );
      }

      const querySnapshot = await getDocs(vQuery);
      const newVideos = querySnapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
      }));

      if (isLoadMore) {
        setVideos(prev => [...prev, ...newVideos]);
      } else {
        setVideos(newVideos);
      }

      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1] || null);
      setHasMore(querySnapshot.docs.length === 12);
    } catch (error) {
      console.error("Error fetching videos", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, []);

  return (
    <div className="pt-8">
      <div className="flex justify-between items-end mb-12">
        <div className="max-w-2xl">
          <h1 className="text-5xl font-heading text-cozy-charcoal mb-4">
            Recent Uploads
          </h1>
          <p className="text-dusty-gray text-lg font-medium">
            Hand-picked videos from the community. Finite, calm, and cozy.
          </p>
        </div>
      </div>

      {videos.length === 0 && !loading ? (
        <div className="text-center py-24 bg-paper-white rounded-[3rem] border-4 border-dashed border-soft-sky-blue px-8 shadow-cozy">
          <span className="text-6xl mb-6 block">☁️</span>
          <p className="text-dusty-gray font-medium italic text-xl">The clouds are empty right now. Be the first to upload a video!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-12">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="mt-20 text-center pb-12">
          <button
            onClick={() => fetchVideos(true)}
            disabled={loading}
            className="px-12 py-4 bg-lavender-milk text-cozy-charcoal rounded-full font-bold shadow-cozy hover:brightness-105 active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? "Loading..." : "Show More"}
          </button>
        </div>
      )}
    </div>
  );
}
