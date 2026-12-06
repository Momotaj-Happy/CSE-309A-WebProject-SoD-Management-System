import { useState } from 'react';
import { type Course, parseScheduleApi } from '../services/api';

export function useScheduleParser() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const parseText = async (rawText: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await parseScheduleApi(rawText);
      const parsed = res.courses || [];
      setCourses(parsed);
      if (parsed.length === 0) {
        setError(
          'Format not recognized. Please copy the raw schedule table from the IRAS portal.'
        );
      }
    } catch (err: any) {
      setCourses([]);
      setError(err.message || 'Error processing raw text');
    } finally {
      setLoading(false);
    }
  };

  return { courses, loading, error, parseText };
}