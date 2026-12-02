import {
  Camera,
  GeoJSONSource,
  Images,
  Layer,
  Map,
  type CameraRef,
  type StyleSpecification,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { SalonCard } from '../../../components/salon/SalonCard';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { RAYON_KM, useSalonsProches } from '../../../hooks/useSalonsProches';
import { rechercherSalonsProches } from '../../../services/supabase/salons';
import type { SalonProche } from '../../../types/database.types';
import { distanceApproxKm } from '../../../utils/distance';
import type { PressEventWithFeatures } from '@maplibre/maplibre-react-native';

const ZOOM_INITIAL = 13;
const ZOOM_MIN = 3;
const ZOOM_MAX = 18;

// Fond de carte 100% gratuit : tuiles OpenStreetMap brutes (raster), sans
// clé ni service payant. Mention légale ODbL obligatoire.
const STYLE_OSM: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© les contributeurs d\'OpenStreetMap',
    },
  },
  // Nécessaire uniquement pour le chiffre affiché sur les clusters
  // (text-field) — les pins individuels n'utilisent que des icônes, pas de
  // texte. Service de polices gratuit, sans clé (OpenMapTiles).
  glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

export default function CarteNative() {
  const { salons, chargement, erreur, latitude, longitude, rayonKm } = useSalonsProches();
  const cameraRef = useRef<CameraRef>(null);

  // Les salons affichés sur la carte ne sont plus figés sur la position du
  // client : ils se recalculent autour du centre actuel de la carte à chaque
  // déplacement (voir surChangementRegion), sinon on ne voyait jamais les
  // salons en dehors du rayon initial de 5 km autour de sa propre position.
  const [salonsAffiches, setSalonsAffiches] = useState<SalonProche[]>([]);
  const [rechercheZoneEnCours, setRechercheZoneEnCours] = useState(false);
  const dernierCentreRef = useRef<{ lat: number; lng: number } | null>(null);
  const requeteIdRef = useRef(0);
  const [zoomActuel, setZoomActuel] = useState(ZOOM_INITIAL);

  useEffect(() => {
    if (chargement) return;
    setSalonsAffiches(salons);
    dernierCentreRef.current = { lat: latitude, lng: longitude };
  }, [chargement, salons, latitude, longitude]);

  const zoomer = (delta: number) => {
    const nouveauZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomActuel + delta));
    cameraRef.current?.zoomTo(nouveauZoom, { duration: 200 });
  };

  const surChangementRegion = async (event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    setZoomActuel(event.nativeEvent.zoom);

    const [lng, lat] = event.nativeEvent.center;
    const dernier = dernierCentreRef.current;
    // Évite de re-requêter pour un déplacement négligeable (ex. léger recentrage).
    if (dernier && distanceApproxKm(dernier.lat, dernier.lng, lat, lng) < 0.5) return;

    dernierCentreRef.current = { lat, lng };
    const idRequete = ++requeteIdRef.current;
    setRechercheZoneEnCours(true);
    try {
      const resultats = await rechercherSalonsProches(lat, lng, RAYON_KM);
      if (idRequete !== requeteIdRef.current) return; // une requête plus récente a déjà démarré
      setSalonsAffiches(resultats);
    } catch {
      // Échec ponctuel (réseau...) : on garde l'affichage précédent plutôt que de le vider.
    } finally {
      if (idRequete === requeteIdRef.current) setRechercheZoneEnCours(false);
    }
  };

  // Les salons sont dessinés directement dans le rendu natif de la carte
  // (GeoJSONSource + Layer), pas via des vues superposées (Marker) : à forte
  // densité, des Marker individuels peuvent déborder du cadre de la carte.
  // Ça permet aussi un vrai regroupement (clustering) des pins proches.
  const donneesGeoJSON: GeoJSON.FeatureCollection = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: salonsAffiches.map((salon) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [salon.longitude, salon.latitude] },
        properties: { id: salon.id, statut: salon.statut },
      })),
    }),
    [salonsAffiches]
  );

  // Position du client affichée sur la carte (même source que le centrage
  // initial de la caméra et le calcul du rayon de recherche) : on préfère
  // réutiliser `useLocation`/expo-location plutôt que le composant natif
  // <NativeUserLocation>, qui dépend du Fused Location Provider de Google
  // Play Services et ne remonte parfois aucune position (notamment en
  // émulateur, où aucun fournisseur ne délivre jamais de fix).
  const donneesPositionClient: GeoJSON.FeatureCollection = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [longitude, latitude] }, properties: {} }],
    }),
    [latitude, longitude]
  );

  const surAppuiCarte = (event: NativeSyntheticEvent<PressEventWithFeatures>) => {
    const feature = event.nativeEvent.features?.[0];
    if (!feature || feature.geometry.type !== 'Point') return;

    if (feature.properties?.cluster) {
      const [lng, lat] = feature.geometry.coordinates;
      cameraRef.current?.easeTo({ center: [lng, lat], zoom: 15, duration: 300 });
    } else if (feature.properties?.id) {
      router.push(`/(client)/salon/${feature.properties.id}`);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.carte}>
        <Map mapStyle={STYLE_OSM} style={styles.map} onRegionDidChange={surChangementRegion}>
          <Camera ref={cameraRef} initialViewState={{ center: [longitude, latitude], zoom: ZOOM_INITIAL }} />

          <Images
            images={{
              'pin-salon': require('../../../assets/carte/pin-salon.png'),
              'pin-salon-partenaire': require('../../../assets/carte/pin-salon-partenaire.png'),
              'pin-cluster': require('../../../assets/carte/pin-cluster.png'),
            }}
          />

          <GeoJSONSource
            id="salons"
            data={donneesGeoJSON}
            cluster
            clusterRadius={45}
            clusterMinPoints={3}
            onPress={surAppuiCarte}
          >
            <Layer
              id="salons-clusters"
              type="symbol"
              filter={['has', 'point_count']}
              layout={{
                'icon-image': 'pin-cluster',
                'icon-size': 0.15,
                'icon-anchor': 'bottom',
                'icon-allow-overlap': true,
                'icon-ignore-placement': true,
                'text-field': ['get', 'point_count'],
                'text-font': ['Open Sans Bold'],
                'text-size': 15,
                'text-anchor': 'bottom',
                // Calculé pour que le chiffre tombe exactement au centre du
                // rond de l'icône (cy=114 sur une image 240x312, ancrée par
                // son bas) : (demi-hauteur des chiffres en em) - (distance
                // bas-icône→centre-du-rond convertie en em du texte).
                'text-offset': [0, -1.62],
                'text-allow-overlap': true,
                'text-ignore-placement': true,
              }}
              paint={{
                'text-color': '#ffffff',
                'text-halo-color': 'rgba(18,15,12,0.65)',
                'text-halo-width': 1.2,
              }}
            />
            <Layer
              id="salons-points"
              type="symbol"
              filter={['!', ['has', 'point_count']]}
              layout={{
                // Pin doré dédié pour les salons réservables (partenaires) :
                // même distinction visuelle que le badge "Réservable" utilisé
                // partout ailleurs dans l'app (voir components/ui/Badge.tsx).
                'icon-image': ['case', ['==', ['get', 'statut'], 'reservable'], 'pin-salon-partenaire', 'pin-salon'],
                'icon-size': 0.13,
                'icon-anchor': 'bottom',
                'icon-allow-overlap': true,
                'icon-ignore-placement': true,
              }}
            />
          </GeoJSONSource>

          <GeoJSONSource id="position-client" data={donneesPositionClient}>
            <Layer
              id="position-client-halo"
              type="circle"
              paint={{
                'circle-radius': 16,
                'circle-color': '#4a90e2',
                'circle-opacity': 0.25,
              }}
            />
            <Layer
              id="position-client-point"
              type="circle"
              paint={{
                'circle-radius': 7,
                'circle-color': '#4a90e2',
                'circle-stroke-width': 3,
                'circle-stroke-color': '#ffffff',
              }}
            />
          </GeoJSONSource>
        </Map>

        <View style={styles.controlesZoom}>
          <Pressable
            style={({ pressed }) => [styles.boutonZoom, pressed && styles.boutonZoomPresse]}
            onPress={() => zoomer(1)}
          >
            <Text style={styles.texteBoutonZoom}>+</Text>
          </Pressable>
          <View style={styles.separateurZoom} />
          <Pressable
            style={({ pressed }) => [styles.boutonZoom, pressed && styles.boutonZoomPresse]}
            onPress={() => zoomer(-1)}
          >
            <Text style={styles.texteBoutonZoom}>−</Text>
          </Pressable>
        </View>

        {rechercheZoneEnCours ? (
          <View style={styles.badgeRecherche}>
            <ActivityIndicator size="small" color={couleurs.or} />
            <Text style={styles.texteBadgeRecherche}>Recherche dans cette zone...</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.entete}>
        <Text style={styles.titre}>Autour de vous</Text>
        <Text style={styles.sousTitre}>Rayon de {rayonKm} km</Text>
      </View>

      {chargement ? (
        <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
      ) : erreur ? (
        <Text style={styles.messageEtat}>Impossible de charger les salons : {erreur}</Text>
      ) : (
        <FlatList
          data={salonsAffiches}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.liste}
          ItemSeparatorComponent={() => <View style={{ height: espacements.s }} />}
          renderItem={({ item }) => (
            <SalonCard
              salon={{
                id: item.id,
                nom: item.nom,
                ville: item.ville ?? '',
                distanceKm: item.distance_km,
                note: item.note_moyenne,
                nombreAvis: item.nombre_avis,
                statut: item.statut,
                logoUrl: item.logo_url,
              }}
              onPress={() => router.push(`/(client)/salon/${item.id}`)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  carte: { height: '42%', borderBottomWidth: 1, borderBottomColor: couleurs.ligneEncre, overflow: 'hidden' },
  map: { flex: 1 },
  entete: { padding: espacements.l, paddingBottom: espacements.s },
  titre: { fontFamily: typographie.serif, fontSize: 22, fontWeight: '700', color: couleurs.texteSurEncre },
  sousTitre: { fontSize: 13, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  liste: { paddingHorizontal: espacements.l, paddingBottom: espacements.xxl, gap: espacements.s },
  messageEtat: { color: couleurs.texteMuteSurEncre, marginTop: espacements.s, paddingHorizontal: espacements.l },
  badgeRecherche: {
    position: 'absolute',
    top: espacements.s,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: espacements.m,
    paddingVertical: 6,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(18,15,12,0.85)',
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  texteBadgeRecherche: { fontSize: 12, color: couleurs.texteSurEncre, fontWeight: '600' },
  controlesZoom: {
    position: 'absolute',
    right: espacements.s,
    bottom: 44,
    borderRadius: rayons.moyen,
    backgroundColor: 'rgba(18,15,12,0.85)',
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    overflow: 'hidden',
  },
  boutonZoom: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  boutonZoomPresse: { backgroundColor: 'rgba(201,162,75,0.2)' },
  separateurZoom: { height: 1, backgroundColor: couleurs.ligneEncre },
  texteBoutonZoom: { fontSize: 20, fontWeight: '700', color: couleurs.or, lineHeight: 22 },
});
