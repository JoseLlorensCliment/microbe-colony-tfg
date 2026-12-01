import React, { useState, useEffect } from 'react';
import { Compass, Clock, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '../services/api';

interface ExpeditionsViewProps {
  onCoinsUpdated: (newCoins: number) => void;
}

export function ExpeditionsView({ onCoinsUpdated }: ExpeditionsViewProps) {
  const [expeditions, setExpeditions] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Misiones predefinidas de la base de datos
  const missions = [
    { id: 'mission-1', title: 'Patrulla Perimetral', difficulty: 'Fácil', durationSeconds: 30, rewardCoins: 150 },
    { id: 'mission-2', title: 'Exploración de Cavernas Oscuras', difficulty: 'Media', durationSeconds: 120, rewardCoins: 500 },
    { id: 'mission-3', title: 'Incursión en la Fortaleza Dragón', difficulty: 'Difícil', durationSeconds: 300, rewardCoins: 1500 }
  ];

  const fetchData = async () => {
    try {
      setLoading(true);
      const [expRes, invRes] = await Promise.all([
        api.get('/expeditions'),
        api.get('/inventory')
      ]);

      setExpeditions(expRes.data.data);
      setUnits(invRes.data.data);

      const availableUnit = invRes.data.data.find((u: any) => !u.isBusy);
      if (availableUnit) {
        setSelectedUnitId(availableUnit.id);
      }
    } catch (err: any) {
      setError('Error al recuperar datos de expediciones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Temporizador en tiempo real (Tick cada 1 segundo)
  useEffect(() => {
    const timer = setInterval(() => {
      setExpeditions((prev) =>
        prev.map((exp) => {
          if (exp.remainingSeconds > 0) {
            const nextSec = exp.remainingSeconds - 1;
            return {
              ...exp,
              remainingSeconds: nextSec,
              isCompleted: nextSec <= 0
            };
          }
          return exp;
        })
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleStartExpedition = async (missionId: string) => {
    if (!selectedUnitId) {
      alert('Debes seleccionar una unidad disponible');
      return;
    }

    try {
      await api.post('/expeditions/start', { missionId, unitId: selectedUnitId });
      await fetchData(); // Recargar estado de expediciones e inventario
    } catch (err: any) {
      alert(err.response?.data?.error || 'Error al iniciar la expedición');
    }
  };

  const handleClaim = async (expeditionId: string) => {
    try {
      const response = await api.post(`/expeditions/${expeditionId}/claim`);
      const { newTotalCoins } = response.data.data;
      onCoinsUpdated(newTotalCoins);
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Error al reclamar la recompensa');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <RefreshCw className="w-8 h-8 text-bio-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Gestión de Expediciones Asíncronas</h2>
        <p className="text-slate-400 text-sm">
          Despliega unidades en misiones cronometradas. Las unidades ocupadas no podrán ser usadas en otras tareas.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Selector de Unidad Desplegable */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-300">Unidad Seleccionada para Próxima Misión:</span>
        <select
          value={selectedUnitId}
          onChange={(e) => setSelectedUnitId(e.target.value)}
          className="bg-slate-950 border border-slate-700 text-slate-200 text-sm rounded-lg px-4 py-2 w-72"
        >
          {units.map((unit) => (
            <option key={unit.id} value={unit.id} disabled={unit.isBusy}>
              {unit.name} (Nv. {unit.level}) {unit.isBusy ? '🔒 (En Expedición)' : '✅ (Disponible)'}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de Misiones Disponibles */}
      <div className="space-y-4">
        <h3 className="font-bold text-lg text-slate-200">Misiones Disponibles</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {missions.map((mission) => (
            <div key={mission.id} className="p-6 bg-slate-900 border border-slate-800 rounded-xl space-y-4 flex flex-col justify-between">
              <div>
                <span className="px-2 py-0.5 bg-bio-500/20 text-bio-300 rounded text-xs font-semibold">
                  {mission.difficulty}
                </span>
                <h4 className="font-bold text-lg mt-2 text-white">{mission.title}</h4>
                <div className="mt-2 text-xs text-slate-400 space-y-1">
                  <div>Duración: <span className="text-slate-200 font-semibold">{mission.durationSeconds} seg</span></div>
                  <div>Recompensa: <span className="text-amber-400 font-semibold">{mission.rewardCoins} Monedas</span></div>
                </div>
              </div>

              <button
                onClick={() => handleStartExpedition(mission.id)}
                disabled={!selectedUnitId}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-bold text-xs rounded-lg transition flex items-center justify-center space-x-1"
              >
                <Compass className="w-4 h-4" />
                <span>Desplegar Unidad</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Expediciones Activas en Tiempo Real */}
      <div className="space-y-4">
        <h3 className="font-bold text-lg text-slate-200">Expediciones Activas & Completadas</h3>

        {expeditions.length === 0 ? (
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl text-slate-400 text-sm">
            No tienes expediciones activas. Selecciona una unidad y despliégala en una misión.
          </div>
        ) : (
          <div className="space-y-3">
            {expeditions.map((exp) => (
              <div key={exp.id} className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-white">{exp.mission.title}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Unidad: <span className="text-bio-400 font-semibold">{exp.assignedUnit?.character?.name || 'Unidad Externa'}</span>
                  </p>
                </div>

                <div className="flex items-center space-x-6">
                  {exp.claimed ? (
                    <span className="px-3 py-1 bg-slate-800 text-slate-400 rounded-full text-xs font-semibold">
                      ✓ Reclamado
                    </span>
                  ) : exp.isCompleted ? (
                    <button
                      onClick={() => handleClaim(exp.id)}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition shadow-lg animate-bounce flex items-center space-x-1"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Reclamar +{exp.mission.rewardCoins} Monedas</span>
                    </button>
                  ) : (
                    <div className="flex items-center space-x-2 text-xs font-mono bg-slate-950 px-3 py-1.5 border border-slate-800 rounded-lg text-amber-300">
                      <Clock className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Faltan {exp.remainingSeconds} seg</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
