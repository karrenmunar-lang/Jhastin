import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatchUploadModal } from './components/BatchUploadModal';
import { Footer } from './components/Footer';
import { GroupPhotoSection } from './components/GroupPhotoSection';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LiteraryAnalysisSection } from './components/LiteraryAnalysisSection';
import { PlainCharacterList } from './components/PlainCharacterList';
import { SymbolismSection } from './components/SymbolismSection';
import { GATSBY_CHARACTERS } from './data/gatsbyCast';
import {
  filterCastMembers,
  getEnsembleStats,
  isEditorModeEnabled,
  mergeGroupPhotoState,
  mergeMemberOverride,
  mergePublishedGroupPhoto,
  mergePublishedOverrides,
  validateImageFile,
  type CastFilter,
  type GroupPhotoState,
  type MemberOverridesMap,
  type PublishedCastPayload,
} from './utils/castLogic';
import {
  clearCastOverrides,
  clearGroupPhoto,
  loadCastOverrides,
  loadGroupPhoto,
  loadPublishedCast,
  processImageFileToDataUrl,
  saveCastOverrides,
  saveGroupPhoto,
} from './utils/castStorage';

function readEditorModeFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return isEditorModeEnabled(window.location.search, window.location.hash);
}

export default function App() {
  const [isEditMode, setIsEditMode] = useState<boolean>(readEditorModeFromLocation);
  const [overrides, setOverrides] = useState<MemberOverridesMap>({});
  const [groupPhoto, setGroupPhoto] = useState<GroupPhotoState>({});
  const [storageReady, setStorageReady] = useState(false);
  const [activeFilter, setActiveFilter] = useState<CastFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const shouldPersistOverridesRef = useRef(false);
  const shouldPersistGroupRef = useRef(false);

  useEffect(() => {
    function syncMode() {
      const next = readEditorModeFromLocation();
      setIsEditMode(next);
      if (!next) {
        setBatchModalOpen(false);
      }
    }
    window.addEventListener('popstate', syncMode);
    window.addEventListener('hashchange', syncMode);
    return () => {
      window.removeEventListener('popstate', syncMode);
      window.removeEventListener('hashchange', syncMode);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadPublishedCast(), loadCastOverrides(), loadGroupPhoto()]).then(
      ([publishedCast, localOverrides, localGroup]) => {
        if (!cancelled) {
          setOverrides(mergePublishedOverrides(publishedCast.overrides, localOverrides));
          setGroupPhoto(mergePublishedGroupPhoto(publishedCast.groupPhoto, localGroup));
          setStorageReady(true);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageReady || !shouldPersistOverridesRef.current) return;
    void saveCastOverrides(overrides);
  }, [overrides, storageReady]);

  useEffect(() => {
    if (!storageReady || !shouldPersistGroupRef.current) return;
    void saveGroupPhoto(groupPhoto);
  }, [groupPhoto, storageReady]);

  const stats = useMemo(
    () => getEnsembleStats(GATSBY_CHARACTERS, overrides),
    [overrides]
  );

  const filteredCharacters = useMemo(
    () => filterCastMembers(GATSBY_CHARACTERS, overrides, activeFilter, searchQuery),
    [overrides, activeFilter, searchQuery]
  );

  const handleExitEditMode = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('edit');
    url.searchParams.delete('studio');
    if (url.hash === '#edit' || url.hash === '#studio') {
      url.hash = '';
    }
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    setBatchModalOpen(false);
    setIsEditMode(false);
    if (activeFilter === 'Uploaded') {
      setActiveFilter('All');
    }
  }, [activeFilter]);

  const handleUploadFile = useCallback(
    async (characterId: string, file: File): Promise<string | null> => {
      const validation = validateImageFile({
        type: file.type,
        size: file.size,
        name: file.name,
      });
      if (!validation.valid) {
        return validation.error ?? 'Invalid image file.';
      }

      try {
        const dataUrl = await processImageFileToDataUrl(file);
        shouldPersistOverridesRef.current = true;
        setOverrides((prev) => ({
          ...prev,
          [characterId]: mergeMemberOverride(prev[characterId], {
            portraitDataUrl: dataUrl,
            portraitFileName: file.name,
          }),
        }));
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Unable to process image file.';
      }
    },
    []
  );

  const handleRemovePortrait = useCallback((characterId: string) => {
    shouldPersistOverridesRef.current = true;
    setOverrides((prev) => {
      const current = prev[characterId];
      if (!current) return prev;
      const next = { ...current };
      delete next.portraitDataUrl;
      delete next.portraitFileName;
      if (!next.memberName && !next.customNote) {
        const copy = { ...prev };
        delete copy[characterId];
        return copy;
      }
      return {
        ...prev,
        [characterId]: mergeMemberOverride(next, {}),
      };
    });
  }, []);

  const handleRenameMember = useCallback((characterId: string, memberName: string) => {
    shouldPersistOverridesRef.current = true;
    setOverrides((prev) => ({
      ...prev,
      [characterId]: mergeMemberOverride(prev[characterId], {
        memberName: memberName.trim() ? memberName : undefined,
      }),
    }));
  }, []);

  const handleSaveDetails = useCallback(
    (characterId: string, memberName: string, customNote: string) => {
      shouldPersistOverridesRef.current = true;
      setOverrides((prev) => ({
        ...prev,
        [characterId]: mergeMemberOverride(prev[characterId], {
          memberName: memberName.trim() ? memberName.trim() : undefined,
          customNote: customNote.trim() ? customNote.trim() : undefined,
        }),
      }));
    },
    []
  );

  const handleResetAll = useCallback(() => {
    shouldPersistOverridesRef.current = false;
    setOverrides({});
    void clearCastOverrides();
    if (activeFilter === 'Uploaded') {
      setActiveFilter('All');
    }
  }, [activeFilter]);

  const handleUploadGroupPhoto = useCallback(async (file: File): Promise<string | null> => {
    const validation = validateImageFile({
      type: file.type,
      size: file.size,
      name: file.name,
    });
    if (!validation.valid) {
      return validation.error ?? 'Invalid image file.';
    }

    try {
      const dataUrl = await processImageFileToDataUrl(file, 1600);
      shouldPersistGroupRef.current = true;
      setGroupPhoto((prev) =>
        mergeGroupPhotoState(prev, {
          imageDataUrl: dataUrl,
          fileName: file.name,
        })
      );
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Unable to process image file.';
    }
  }, []);

  const handleRemoveGroupPhoto = useCallback(() => {
    shouldPersistGroupRef.current = true;
    setGroupPhoto((prev) => {
      const next = { ...prev };
      delete next.imageDataUrl;
      delete next.fileName;
      if (!next.caption) {
        shouldPersistGroupRef.current = false;
        void clearGroupPhoto();
        return {};
      }
      return mergeGroupPhotoState(next, {});
    });
  }, []);

  const handleSaveGroupCaption = useCallback((caption: string) => {
    shouldPersistGroupRef.current = true;
    setGroupPhoto((prev) =>
      mergeGroupPhotoState(prev, {
        caption: caption.trim() ? caption.trim() : undefined,
      })
    );
  }, []);

  const handleExportCast = useCallback(() => {
    const payload: PublishedCastPayload = {
      groupPhoto,
      overrides,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'published-cast.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [groupPhoto, overrides]);

  return (
    <div id="top" className="relative min-h-screen text-[#F7F3EA]">
      {/* Fixed Text-Free Celestial Eyes Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <img
          src="/src/assets/images/gatsby_celestial_bg_1796513473318.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          isEditMode={isEditMode}
          onOpenBatchModal={() => setBatchModalOpen(true)}
          onExitEditMode={handleExitEditMode}
        />

        <main className="flex-1">
          <HeroSection
            isEditMode={isEditMode}
            stats={stats}
            onOpenBatchModal={() => setBatchModalOpen(true)}
            onExportCast={handleExportCast}
          />

          <GroupPhotoSection
            isEditMode={isEditMode}
            groupPhoto={groupPhoto}
            onUploadGroupPhoto={handleUploadGroupPhoto}
            onRemoveGroupPhoto={handleRemoveGroupPhoto}
            onSaveCaption={handleSaveGroupCaption}
          />

          <PlainCharacterList
            isEditMode={isEditMode}
            filteredCharacters={filteredCharacters}
            overrides={overrides}
            activeFilter={activeFilter}
            searchQuery={searchQuery}
            onFilterChange={setActiveFilter}
            onSearchChange={setSearchQuery}
            onUploadFile={handleUploadFile}
            onRemovePortrait={handleRemovePortrait}
            onSaveDetails={handleSaveDetails}
            onResetAll={handleResetAll}
          />

          <LiteraryAnalysisSection />

          <SymbolismSection />
        </main>

        <Footer isEditMode={isEditMode} />
      </div>

      {isEditMode && (
        <BatchUploadModal
          isOpen={batchModalOpen}
          characters={GATSBY_CHARACTERS}
          overrides={overrides}
          stats={stats}
          onClose={() => setBatchModalOpen(false)}
          onUploadFile={handleUploadFile}
          onRemovePortrait={handleRemovePortrait}
          onRenameMember={handleRenameMember}
          onExportCast={handleExportCast}
        />
      )}
    </div>
  );
}

