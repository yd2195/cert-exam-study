import { useEffect, useState } from 'react';
import { useApp } from './store';
import { useRoute } from './router';
import ExamSelect from './screens/ExamSelect';
import ExamHome from './screens/ExamHome';
import Quiz from './screens/Quiz';
import MockExam from './screens/MockExam';
import BucketView from './screens/BucketView';
import Stats from './screens/Stats';
import SettingsScreen from './screens/Settings';
import Browse from './screens/Browse';

export default function App() {
  const route = useRoute();
  const { loadExam, exam } = useApp();
  const examId = route[0] === 'e' ? route[1] : undefined;
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (examId && exam?.def.id !== examId) {
      setError(undefined);
      loadExam(examId).catch((e) => setError(String(e.message ?? e)));
    }
  }, [examId, exam?.def.id, loadExam]);

  if (route[0] === 'settings') return <SettingsScreen />;
  if (!examId) return <ExamSelect />;
  if (error) return <div className="page"><p className="error">{error}</p><a href="#/">처음으로</a></div>;
  if (!exam || exam.def.id !== examId) return <div className="page loading">문제를 불러오는 중…</div>;

  const sub = route[2];
  switch (sub) {
    case 'quiz':
      return <Quiz />;
    case 'mock':
      return <MockExam mockId={route[3]} />;
    case 'bucket':
      return <BucketView bucket={route[3]} />;
    case 'browse':
      return <Browse />;
    case 'stats':
      return <Stats />;
    default:
      return <ExamHome key={examId} />;
  }
}
