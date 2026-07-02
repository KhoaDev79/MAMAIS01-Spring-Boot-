"use client";
import { useEffect } from 'react';

/**
 * useClickOutside — fires callback when user clicks outside ref element
 * @param {React.RefObject} ref
 * @param {function} callback
 */
const useClickOutside = (ref, callback) => {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        callback();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, callback]);
};

export default useClickOutside;
