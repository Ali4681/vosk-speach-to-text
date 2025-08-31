import { Audio } from "expo-av";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const FLASK_SERVER_URL = "http://192.168.74.21:5000"; // Replace with your server IP

export default function VoskSpeechRecognition() {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [permissionResponse, requestPermission] = Audio.usePermissions();

  useEffect(() => {
    // Request audio permissions on component mount
    if (!permissionResponse?.granted) {
      requestPermission();
    }
  }, []);

  const startRecording = async () => {
    try {
      if (!permissionResponse?.granted) {
        const permission = await requestPermission();
        if (!permission.granted) {
          Alert.alert(
            "Permission required",
            "Please grant microphone permission"
          );
          return;
        }
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Use explicit recording options to ensure WAV format
      const { recording } = await Audio.Recording.createAsync({
        android: {
          extension: ".wav",
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          outputFormat: Audio.AndroidOutputFormat.DEFAULT,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
        },
        ios: {
          extension: ".wav",
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          audioQuality: Audio.IOSAudioQuality.HIGH,
        },
      } as Audio.RecordingOptions);

      setRecording(recording);
      setIsRecording(true);
      console.log("Recording started");
    } catch (err) {
      console.error("Failed to start recording", err);
      Alert.alert("Error", "Failed to start recording");
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      const uri = recording.getURI();
      console.log("Recording stopped and stored at", uri);

      // Check if uri is not null before sending to server
      if (uri) {
        // Check the file extension
        if (uri.endsWith(".m4a")) {
          Alert.alert(
            "Format Issue",
            "Recording saved as M4A. The server might not process this format correctly. Please check your recording settings."
          );
        }
        await transcribeAudio(uri);
      } else {
        Alert.alert("Error", "Failed to get recording file");
      }

      setRecording(null);
    } catch (error) {
      console.error("Error stopping recording:", error);
      Alert.alert("Error", "Failed to stop recording");
    }
  };

  const transcribeAudio = async (audioUri: string) => {
    setIsLoading(true);
    setTranscription("Processing...");

    try {
      // Create FormData for file upload
      const formData = new FormData();

      // Extract file extension from URI
      const fileExtension = audioUri.split(".").pop() || "wav";
      const mimeType = fileExtension === "wav" ? "audio/wav" : "audio/m4a";

      // Add the audio file to FormData with proper typing
      formData.append("audio", {
        uri: audioUri,
        type: mimeType,
        name: `recording.${fileExtension}`,
      } as any);

      const response = await fetch(`${FLASK_SERVER_URL}/transcribe`, {
        method: "POST",
        body: formData,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success) {
        setTranscription(result.transcription || "No speech detected");
      } else {
        setTranscription(`Error: ${result.error}`);
      }
    } catch (error: unknown) {
      console.error("Transcription error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      setTranscription(`Network error: ${errorMessage}`);
      Alert.alert(
        "Error",
        "Failed to transcribe audio. Check your server connection."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const clearTranscription = () => {
    setTranscription("");
  };

  const testServerConnection = async () => {
    try {
      const response = await fetch(`${FLASK_SERVER_URL}/`);
      const result = await response.json();
      Alert.alert("Server Status", result.status || "Server is running");
    } catch (error) {
      Alert.alert(
        "Connection Error",
        "Could not connect to server. Check if Flask server is running."
      );
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Vosk Speech Recognition</Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[
            styles.button,
            isRecording ? styles.stopButton : styles.startButton,
          ]}
          onPress={isRecording ? stopRecording : startRecording}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>
            {isRecording ? "Stop Recording" : "Start Recording"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.testButton]}
          onPress={testServerConnection}
        >
          <Text style={styles.buttonText}>Test Server</Text>
        </TouchableOpacity>

        {transcription !== "" && (
          <TouchableOpacity
            style={[styles.button, styles.clearButton]}
            onPress={clearTranscription}
          >
            <Text style={styles.buttonText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.statusContainer}>
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>Recording...</Text>
          </View>
        )}

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#007AFF" />
            <Text style={styles.loadingText}>Transcribing...</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.transcriptionContainer}>
        <Text style={styles.transcriptionLabel}>Transcription:</Text>
        <Text style={styles.transcriptionText}>
          {transcription || "No transcription yet. Start recording to begin."}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#f5f5f5",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 30,
    color: "#333",
  },
  buttonContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    marginVertical: 10,
    minWidth: 200,
    alignItems: "center",
  },
  startButton: {
    backgroundColor: "#4CAF50",
  },
  stopButton: {
    backgroundColor: "#f44336",
  },
  testButton: {
    backgroundColor: "#2196F3",
  },
  clearButton: {
    backgroundColor: "#FF9800",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  statusContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  recordingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "red",
    marginRight: 8,
  },
  recordingText: {
    color: "red",
    fontSize: 16,
    fontWeight: "bold",
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  loadingText: {
    marginLeft: 10,
    fontSize: 16,
    color: "#007AFF",
  },
  transcriptionContainer: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    padding: 15,
    maxHeight: 300,
  },
  transcriptionLabel: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#333",
  },
  transcriptionText: {
    fontSize: 16,
    lineHeight: 24,
    color: "#555",
  },
});
