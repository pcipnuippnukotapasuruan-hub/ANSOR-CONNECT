import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFeedback } from '../../context/FeedbackContext.tsx';
import {
  Newspaper,
  Plus,
  Heart,
  Eye,
  X,
  Edit3,
  Trash2,
  Upload,
  Camera,
} from 'lucide-react';
import { News, NewsCategory, OrgType } from '../../types/index.ts';
import { ROOT_ORG_ID } from '../../data/organizationsData.ts';
import { createNews, updateNews, deleteNews } from '../../lib/dataService.ts';
import { processImageUpload } from '../../lib/imageUpload.ts';

interface MediaCenterModuleProps {
  newsList: News[];
  onRefresh?: () => void;
}

const NEWS_CATEGORIES: NewsCategory[] = [
  'Kegiatan PC',
  'Kegiatan PAC/PR',
  'Kaderisasi & Banser',
  'MDS Rijalul Ansor',
  'Opini & Khutbah',
  'Pengumuman',
  'Dokumentasi',
];

export const MediaCenterModule: React.FC<MediaCenterModuleProps> = ({ newsList, onRefresh }) => {
  const { isPcAdmin, userProfile, activeOrgId, currentOrganization } = useAuth();
  const { showToast, confirmAction } = useFeedback();

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<News | null>(null);

  const [isAddNewsOpen, setIsAddNewsOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<News | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const [newsForm, setNewsForm] = useState<{
    title: string;
    category: NewsCategory;
    excerpt: string;
    content: string;
    tags: string;
    activityOrigin: string;
    organizationLevel: OrgType;
    visibility: 'internal' | 'public';
    featuredImageUrl: string;
  }>({
    title: '',
    category: 'Kegiatan PC',
    excerpt: '',
    content: '',
    tags: 'GP Ansor, Kota Pasuruan, Banser',
    activityOrigin: 'Kota Pasuruan',
    organizationLevel: 'PC',
    visibility: 'public',
    featuredImageUrl: '',
  });

  const filterChips = ['Semua', ...NEWS_CATEGORIES];

  const filteredNews = newsList.filter((n) => {
    if (activeCategory !== 'all' && n.category !== activeCategory) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        n.title.toLowerCase().includes(term) ||
        n.content.toLowerCase().includes(term) ||
        (n.authorOrgName || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const handleOpenAdd = () => {
    setEditingNews(null);
    setNewsForm({
      title: '',
      category: isPcAdmin ? 'Kegiatan PC' : 'Kegiatan PAC/PR',
      excerpt: '',
      content: '',
      tags: 'GP Ansor, Kota Pasuruan, Banser',
      activityOrigin: currentOrganization?.cityKabupaten || 'Kota Pasuruan',
      organizationLevel: currentOrganization?.type || (isPcAdmin ? 'PC' : 'PAC'),
      visibility: 'public',
      featuredImageUrl: '',
    });
    setIsAddNewsOpen(true);
  };

  const handleOpenEdit = (item: News) => {
    setEditingNews(item);
    setNewsForm({
      title: item.title,
      category: NEWS_CATEGORIES.includes(item.category) ? item.category : 'Kegiatan PC',
      excerpt: item.excerpt,
      content: item.content,
      tags: item.tags ? item.tags.join(', ') : '',
      activityOrigin: item.activityOrigin || 'Kota Pasuruan',
      organizationLevel: item.organizationLevel || 'PC',
      visibility: item.visibility || 'public',
      featuredImageUrl: item.featuredImageUrl || '',
    });
    setIsAddNewsOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingPhoto(true);
      const dataUrl = await processImageUpload(file, 1000, 600, 0.82);
      setNewsForm((prev) => ({ ...prev, featuredImageUrl: dataUrl }));
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses gambar berita.', 'error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleLike = async (news: News) => {
    try {
      await updateNews(news.id, {
        likesCount: (news.likesCount || 0) + 1,
      });
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal memberikan apresiasi: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleOpenArticle = async (news: News) => {
    setSelectedArticle(news);
    try {
      await updateNews(news.id, {
        viewCount: (news.viewCount || 0) + 1,
      });
      onRefresh?.();
    } catch (err) {
      console.warn('Gagal memperbarui view count artikel:', err);
    }
  };

  const handleCreateOrUpdateNewsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tagsArray = newsForm.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingNews) {
        await updateNews(editingNews.id, {
          title: newsForm.title,
          category: newsForm.category,
          excerpt: newsForm.excerpt,
          content: newsForm.content,
          tags: tagsArray,
          activityOrigin: newsForm.activityOrigin,
          organizationLevel: newsForm.organizationLevel,
          visibility: newsForm.visibility,
          featuredImageUrl: newsForm.featuredImageUrl,
        });
        showToast('Publikasi berita berhasil diperbarui.', 'success');
      } else {
        await createNews({
          title: newsForm.title,
          category: newsForm.category,
          excerpt: newsForm.excerpt,
          content: newsForm.content,
          authorName: userProfile?.displayName || 'Tim Media Cyber Ansor',
          authorOrgId: activeOrgId || ROOT_ORG_ID,
          authorOrgName: currentOrganization?.name || 'PC GP ANSOR Kota Pasuruan',
          publishDate: new Date().toISOString().slice(0, 10),
          tags: tagsArray,
          activityOrigin: newsForm.activityOrigin,
          organizationLevel: newsForm.organizationLevel,
          status: 'published',
          visibility: newsForm.visibility,
          featuredImageUrl: newsForm.featuredImageUrl,
          likesCount: 0,
          viewCount: 1,
        });
        showToast('Berita berhasil dipublikasikan di Media Center GP ANSOR Kota Pasuruan.', 'success');
      }

      setIsAddNewsOpen(false);
      setEditingNews(null);
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menyimpan berita: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  const handleDeleteNews = async (id: string, title: string) => {
    const ok = await confirmAction({
      title: 'Hapus Publikasi',
      message: `Yakin ingin menghapus berita atau dokumentasi "${title}"?`,
      confirmLabel: 'Hapus Publikasi',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      await deleteNews(id);
      if (selectedArticle?.id === id) {
        setSelectedArticle(null);
      }
      showToast(`Publikasi "${title}" berhasil dihapus.`, 'success');
      onRefresh?.();
    } catch (err: any) {
      showToast('Gagal menghapus berita: ' + (err.message || 'Terjadi kesalahan'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-rose-700" />
            <h1 className="text-xl font-bold text-slate-900">ANSOR KOTA PASURUAN MEDIA CENTER</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pusat informasi, dokumentasi foto kegiatan, kajian Aswaja, dan publikasi resmi PC, 4 PAC, dan 34 PR GP ANSOR Kota Pasuruan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4 text-amber-300" />
          <span>Tulis Publikasi Baru</span>
        </button>
      </div>

      {/* Category Chips & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterChips.map((cat) => {
            const val = cat === 'Semua' ? 'all' : cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(val)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeCategory === val
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          placeholder="Cari berita atau artikel..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full lg:w-56 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
        />
      </div>

      {/* News Feed Grid */}
      {filteredNews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Newspaper className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">Belum Ada Publikasi pada Kategori Ini</h3>
          <p className="text-xs text-slate-500">
            Pilih kategori lain atau klik tombol &ldquo;Tulis Publikasi Baru&rdquo; untuk menerbitkan warta kegiatan GP ANSOR Kota Pasuruan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredNews.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              {item.featuredImageUrl ? (
                <div className="relative w-full h-48 bg-slate-900 overflow-hidden">
                  <img
                    src={item.featuredImageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-emerald-950 font-bold uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="text-white/90 text-[10px] font-medium bg-black/40 px-2 py-0.5 rounded backdrop-blur-xs">
                        {item.publishDate}
                      </span>
                    </div>
                    <h2 className="font-extrabold text-base sm:text-lg text-white leading-snug line-clamp-2 drop-shadow-sm">
                      {item.title}
                    </h2>
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white relative">
                  <div className="flex items-center justify-between mb-3 text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-emerald-950 font-bold uppercase tracking-wider">
                      {item.category}
                    </span>
                    <span className="text-emerald-200 font-medium">{item.publishDate}</span>
                  </div>
                  <h2 className="font-extrabold text-base sm:text-lg leading-snug line-clamp-2">
                    {item.title}
                  </h2>
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {item.excerpt || item.content}
                </p>

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 gap-2">
                    <span className="truncate">
                      Penulis: <strong className="text-slate-800">{item.authorName}</strong>
                    </span>
                    <span className="truncate">{item.authorOrgName}</span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <button
                        type="button"
                        onClick={() => handleLike(item)}
                        className="flex items-center gap-1.5 hover:text-rose-600 transition-colors font-medium cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                        <span>{item.likesCount || 0} Apresiasi</span>
                      </button>
                      <span className="flex items-center gap-1">
                        <Eye className="w-4 h-4 text-slate-400" />
                        <span>{item.viewCount || 0} Dilihat</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        title="Edit Berita"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNews(item.id, item.title)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Hapus Berita"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenArticle(item)}
                        className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer ml-1"
                      >
                        Baca
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal: Full Article Reading View */}
      {selectedArticle && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-bold text-xs uppercase">
                {selectedArticle.category}
              </span>
              <button
                type="button"
                aria-label="Tutup artikel"
                onClick={() => setSelectedArticle(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {selectedArticle.featuredImageUrl && (
                <div className="w-full h-64 rounded-2xl overflow-hidden shadow-sm">
                  <img
                    src={selectedArticle.featuredImageUrl}
                    alt={selectedArticle.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <h2 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                {selectedArticle.title}
              </h2>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pb-3 border-b border-slate-100">
                <span>Tanggal: {selectedArticle.publishDate}</span>
                <span>
                  Oleh: {selectedArticle.authorName} ({selectedArticle.authorOrgName})
                </span>
              </div>

              <div className="prose prose-sm text-slate-700 leading-relaxed text-xs sm:text-sm whitespace-pre-line pt-2">
                {selectedArticle.content}
              </div>

              {selectedArticle.tags && selectedArticle.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-4 border-t border-slate-100">
                  {selectedArticle.tags.map((t, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const article = selectedArticle;
                      setSelectedArticle(null);
                      handleOpenEdit(article);
                    }}
                    className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Artikel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const article = selectedArticle;
                      handleDeleteNews(article.id, article.title);
                    }}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer"
                >
                  Tutup Artikel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Tulis / Edit Berita */}
      {isAddNewsOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingNews ? 'Edit Publikasi Berita' : 'Tulis Publikasi Baru Media Center'}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setIsAddNewsOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrUpdateNewsSubmit} className="space-y-3 text-xs">
              {/* Photo Upload Section */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                <div className="w-24 h-16 rounded-lg bg-white border border-dashed border-emerald-300 flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                  {newsForm.featuredImageUrl ? (
                    <img src={newsForm.featuredImageUrl} alt="Header Berita" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center p-1">
                      <Camera className="w-5 h-5 text-emerald-700 mx-auto mb-0.5" />
                      <span className="text-[8px] text-slate-400 font-medium">Foto Berita</span>
                    </div>
                  )}
                  {isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[8px] font-bold">
                      Kompres...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-medium text-xs shadow-xs transition-colors">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>{newsForm.featuredImageUrl ? 'Ganti Foto' : 'Unggah Foto Utama'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={isUploadingPhoto}
                      />
                    </label>
                    {newsForm.featuredImageUrl && (
                      <button
                        type="button"
                        onClick={() => setNewsForm((prev) => ({ ...prev, featuredImageUrl: '' }))}
                        className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Format JPG/PNG, ditampilkan sebagai gambar header artikel.
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul Berita / Publikasi *</label>
                <input
                  type="text"
                  required
                  value={newsForm.title}
                  onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl font-bold"
                  placeholder="Contoh: PC GP ANSOR Kota Pasuruan Gelar Apel Banser & PKD Terpadu"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={newsForm.category}
                    onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value as NewsCategory })}
                    className="w-full px-3 py-2 border rounded-xl bg-slate-50 font-bold"
                  >
                    {NEWS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lokasi / Kecamatan Kegiatan</label>
                  <input
                    type="text"
                    value={newsForm.activityOrigin}
                    onChange={(e) => setNewsForm({ ...newsForm, activityOrigin: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                    placeholder="Contoh: Kec. Panggungrejo, Kota Pasuruan"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ringkasan Berita (Excerpt)</label>
                <textarea
                  rows={2}
                  value={newsForm.excerpt}
                  onChange={(e) => setNewsForm({ ...newsForm, excerpt: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Ringkasan 1-2 kalimat untuk preview..."
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Isi Lengkap Berita / Artikel *</label>
                <textarea
                  rows={6}
                  required
                  value={newsForm.content}
                  onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="Tuliskan isi berita secara lengkap di sini..."
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tags (Pisahkan dengan koma)</label>
                <input
                  type="text"
                  value={newsForm.tags}
                  onChange={(e) => setNewsForm({ ...newsForm, tags: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                  placeholder="GP Ansor, Banser, Kota Pasuruan"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddNewsOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold cursor-pointer"
                >
                  {editingNews ? 'Simpan Perubahan' : 'Terbitkan Publikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
