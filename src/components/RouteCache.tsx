import { ReactNode, useEffect, useRef, useState } from "react";
import { RouteObject, useLocation, useRoutes } from "react-router-dom";

interface RouteCacheProps {
  routes: RouteObject[];
}

function isMediaLiveRoute(pathname: string): boolean {
  return (
    pathname === "/online-puja" ||
    pathname.startsWith("/online-puja/") ||
    pathname === "/abhishek" ||
    pathname === "/dashboard/online-puja" ||
    pathname === "/live-darshan" ||
    pathname === "/dashboard/live-darshan" ||
    pathname === "/priest/live-darshan"
  );
}

const RouteCache = ({ routes }: RouteCacheProps) => {
  const location = useLocation();
  const activeElement = useRoutes(routes, location);
  const [cache, setCache] = useState<Map<string, ReactNode>>(() => new Map());
  const containerRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const cacheKey = `${location.pathname}${location.search}`;
  const skipCacheForCurrent = isMediaLiveRoute(location.pathname);

  useEffect(() => {
    if (!activeElement || skipCacheForCurrent) {
      return;
    }

    setCache((previous) => {
      if (previous.has(cacheKey)) {
        return previous;
      }
      const next = new Map(previous);
      next.set(cacheKey, activeElement);
      return next;
    });
  }, [activeElement, cacheKey, skipCacheForCurrent]);

  // Ensure any hidden cached panels pause orphaned audio/video elements immediately on route switches
  useEffect(() => {
    containerRefs.current.forEach((node, key) => {
      if (!node || key === cacheKey) return;
      node.querySelectorAll("audio, video").forEach((media) => {
        try {
          (media as HTMLMediaElement).pause();
        } catch {
          // ignore
        }
      });
    });
  }, [cacheKey]);

  return (
    <>
      {Array.from(cache.entries()).map(([key, element]) => (
        <div
          key={key}
          ref={(el) => {
            if (el) containerRefs.current.set(key, el);
            else containerRefs.current.delete(key);
          }}
          style={{ display: !skipCacheForCurrent && key === cacheKey ? undefined : "none" }}
        >
          {element}
        </div>
      ))}
      {(skipCacheForCurrent || !cache.has(cacheKey)) && activeElement}
    </>
  );
};

export default RouteCache;
