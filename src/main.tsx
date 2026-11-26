import * as Tooltip from '@radix-ui/react-tooltip';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { EMAIL_CSS } from '@/email/emailCss';
import { HomePage } from '@/home/HomePage';
import { Toast } from '@/ui/Toast';

// редактор — отдельным чанком: главная открывается быстрее, основной бандл не растёт с каталогом блоков
const EditorPage = lazy(() => import('@/editor/EditorPage').then((m) => ({ default: m.EditorPage })));
import '@/styles/app.css';

// CSS письма нужен и в интерфейсе — для миниатюр в библиотеке и инспекторе
const style = document.createElement('style');
style.textContent = EMAIL_CSS;
document.head.appendChild(style);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Tooltip.Provider delayDuration={350}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/email/:id" element={<Suspense fallback={null}><EditorPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toast />
    </Tooltip.Provider>
  </StrictMode>,
);
