import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';

export default function App() {
  const mapRef = useRef<MapView | null>(null);

  const [currentLocation, setCurrentLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [addressInput, setAddressInput] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<Array<{ latitude: number; longitude: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [searchingRoute, setSearchingRoute] = useState(false);

  useEffect(() => {
    let subscription: Location.LocationSubscription;

    (async () => {
      // 1. Pede permissão de localização
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permissão negada', 'Precisamos de acesso ao GPS para o app funcionar.');
        setLoading(false);
        return;
      }

      // 2. Rastreia o GPS em tempo real
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5, // Atualiza a cada 5 metros
        },
        (loc) => {
          setCurrentLocation(loc.coords);
          setLoading(false);
        }
      );
    })();

    return () => {
      if (subscription) subscription.remove();
    };
  }, []);

  // Busca o endereço e desenha a rota via OSRM
  const handleSearchDestination = async () => {
    if (!addressInput.trim() || !currentLocation) return;

    setSearchingRoute(true);

    try {
      // Transforma o texto do endereço em Latitude/Longitude
      const geocoded = await Location.geocodeAsync(addressInput);

      if (geocoded.length === 0) {
        Alert.alert('Aviso', 'Endereço não encontrado.');
        setSearchingRoute(false);
        return;
      }

      const dest = {
        latitude: geocoded[0].latitude,
        longitude: geocoded[0].longitude,
      };

      setDestinationCoords(dest);

      // Busca os pontos da rota na API pública do OSRM
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${currentLocation.longitude},${currentLocation.latitude};${dest.longitude},${dest.latitude}?overview=full&geometries=geojson`;

      const response = await fetch(osrmUrl);
      const data = await response.json();

      if (data.routes && data.routes.length > 0) {
        const points = data.routes[0].geometry.coordinates.map((coord: number[]) => ({
          latitude: coord[1],
          longitude: coord[0],
        }));

        setRouteCoordinates(points);

        // Ajusta a câmera do mapa para mostrar origem e destino
        mapRef.current?.fitToCoordinates(
          [
            { latitude: currentLocation.latitude, longitude: currentLocation.longitude },
            dest,
          ],
          {
            edgePadding: { top: 120, right: 50, bottom: 50, left: 50 },
            animated: true,
          }
        );
      } else {
        Alert.alert('Erro', 'Não foi possível traçar a rota para este local.');
      }
    } catch (error) {
      Alert.alert('Erro', 'Ocorreu um erro ao calcular a rota.');
    } finally {
      setSearchingRoute(false);
    }
  };

  if (loading || !currentLocation) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Obtendo sua localização...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* MAPA */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        showsUserLocation={true}
      >
        {/* Marcador da sua Posição */}
        <Marker
          coordinate={{
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          }}
          title="Você está aqui"
          pinColor="blue"
        />

        {/* Marcador do Destino */}
        {destinationCoords && (
          <Marker
            coordinate={destinationCoords}
            title="Destino"
            pinColor="red"
          />
        )}

        {/* Linha Azul da Rota */}
        {routeCoordinates.length > 0 && (
          <Polyline
            coordinates={routeCoordinates}
            strokeWidth={5}
            strokeColor="#0284c7"
          />
        )}
      </MapView>

      {/* BARRA DE BUSCA */}
      <View style={styles.searchBox}>
        <Text style={styles.searchTitle}>Para onde você quer ir?</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Ex: Av. Paulista, 1000 - SP"
            placeholderTextColor="#94a3b8"
            value={addressInput}
            onChangeText={setAddressInput}
          />
          <TouchableOpacity
            style={styles.button}
            onPress={handleSearchDestination}
            disabled={searchingRoute}
          >
            {searchingRoute ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.buttonText}>Rotas</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  loadingText: {
    marginTop: 8,
    color: '#475569',
    fontWeight: '500',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  searchBox: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 40 : 10,
    left: 16,
    right: 16,
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  searchTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    color: '#1e293b',
  },
  button: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 70,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
});