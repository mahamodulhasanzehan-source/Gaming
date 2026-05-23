import React, { useEffect, useRef } from 'react';
import { auth, db } from '../lib/firebase';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export function SyncManager() {
  const initialSyncDone = useRef(false);

  const mergeData = (localData: any, cloudData: any) => {
    const localTime = localData.lastUpdated || 0;
    const cloudTime = cloudData.lastUpdated || 0;

    // Use timestamp for settings and notes
    const useCloudPrimary = cloudTime > localTime;

    const merged = {
      settings: useCloudPrimary ? { ...localData.settings, ...cloudData.settings } : { ...cloudData.settings, ...localData.settings },
      notes: useCloudPrimary && cloudData.notes ? cloudData.notes : (localData.notes || []),
      lastUpdated: Math.max(localTime, cloudTime)
    };

    // Deep merge usage data (time only goes up)
    const mergedUsage: any = { ...(cloudData.usage || {}) };
    for (const [date, apps] of Object.entries(localData.usage || {})) {
      if (!mergedUsage[date]) mergedUsage[date] = {};
      for (const [appName, seconds] of Object.entries((apps as any) || {})) {
        mergedUsage[date][appName] = Math.max(mergedUsage[date][appName] || 0, seconds as number);
      }
    }

    // Deep merge hourly usage (time only goes up)
    const mergedHourly: any = { ...(cloudData.hourlyUsage || {}) };
    for (const [hour, seconds] of Object.entries(localData.hourlyUsage || {})) {
      mergedHourly[hour] = Math.max(mergedHourly[hour] || 0, seconds as number);
    }

    return {
      ...merged,
      usage: mergedUsage,
      hourlyUsage: mergedHourly
    };
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (initialSyncDone.current) return;
        initialSyncDone.current = true;

        try {
          if (!window.electronAPI) return;
          
          const localData = await window.electronAPI.getAllData();
          const docRef = doc(db, 'users', user.uid, 'backup', 'latest');
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const cloudData = docSnap.data();
            console.log('Merging local and cloud data...');
            
            const merged = mergeData(localData, cloudData);

            // Save merged state back to local PC
            await window.electronAPI.overwriteAllData(merged);
            
            // Save merged state up to Firestore
            await setDoc(docRef, merged);
          } else {
            console.log('No cloud data found. Uploading local data...');
            await setDoc(docRef, localData);
          }
        } catch (error) {
          console.error('Error during initial sync:', error);
        }
      } else {
        // Automatically sign in anonymously if no user is present
        try {
          await signInAnonymously(auth);
          console.log('Signed in anonymously for background sync.');
        } catch (error) {
          console.error('Failed to sign in anonymously:', error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Periodic sync every 1 minute
  useEffect(() => {
    const interval = setInterval(async () => {
      if (auth.currentUser && window.electronAPI) {
        try {
          const localData = await window.electronAPI.getAllData();
          const authUser = auth.currentUser;
          const docRef = doc(db, 'users', authUser.uid, 'backup', 'latest');
          const docSnap = await getDoc(docRef);

          let dataToUpload = localData;
          
          // For safety, perform a merge on periodic syncs too 
          // just in case they used another device
          if (docSnap.exists()) {
             dataToUpload = mergeData(localData, docSnap.data());
             // Only overwrite local if cloud actually had newer data merged in
             if (dataToUpload.lastUpdated > localData.lastUpdated) {
                await window.electronAPI.overwriteAllData(dataToUpload);
             }
          }
          
          await setDoc(docRef, dataToUpload);
          
          // Create a daily snapshot in the cloud as a fail-safe
          const today = new Date().toISOString().split('T')[0];
          const snapshotRef = doc(db, 'users', authUser.uid, 'backup', `snapshot_${today}`);
          await setDoc(snapshotRef, dataToUpload);

          console.log('Periodic sync complete.');
        } catch (error) {
          console.error('Error during periodic sync:', error);
        }
      }
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return null;
}
